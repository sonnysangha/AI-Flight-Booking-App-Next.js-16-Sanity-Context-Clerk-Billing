import { createMCPClient, type MCPClient } from "@ai-sdk/mcp";
import { convertToModelMessages, type UIMessage } from "ai";

import { requireProConciergeUser } from "@/lib/auth";
import {
  createFlightConciergeAgent,
  DEFAULT_ANTHROPIC_MODEL,
} from "@/lib/ai/concierge";
import {
  fetchInitialContext,
  semanticContextMcpUrl,
} from "@/lib/ai/initial-context";
import { AppError, toErrorResponse } from "@/lib/errors";
import { safeConversationId, saveSanitizedConversation } from "@/lib/insights";
import { conciergeRequestSchema, readJson } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  let mcpClient: MCPClient | null = null;
  let closePromise: Promise<void> | null = null;
  const closeMcpClient = () => {
    if (!mcpClient) return Promise.resolve();
    closePromise ??= mcpClient.close().catch(() => undefined);
    return closePromise;
  };
  request.signal.addEventListener("abort", () => void closeMcpClient(), { once: true });
  try {
    // Authorization intentionally precedes all configuration checks, model work, and MCP calls.
    const user = await requireProConciergeUser();
    const body = conciergeRequestSchema.parse(await readJson(request));
    const mcpUrl = process.env.SANITY_CONTEXT_MCP_URL;
    const readToken = process.env.SANITY_API_READ_TOKEN ?? process.env.SANITY_API_TOKEN;
    if (!process.env.ANTHROPIC_API_KEY || !mcpUrl || !readToken) {
      throw new AppError(
        "CONFIGURATION_REQUIRED",
        "The concierge needs ANTHROPIC_API_KEY, SANITY_CONTEXT_MCP_URL, and SANITY_API_READ_TOKEN.",
        503,
      );
    }

    const contextMcpUrl = semanticContextMcpUrl(mcpUrl);
    const initialContext = await fetchInitialContext(contextMcpUrl, readToken);
    if (request.signal.aborted) throw new DOMException("Request aborted", "AbortError");
    const client = await createMCPClient({
      transport: {
        type: "http",
        url: contextMcpUrl,
        headers: { Authorization: `Bearer ${readToken}` },
      },
    });
    mcpClient = client;
    if (request.signal.aborted) throw new DOMException("Request aborted", "AbortError");
    const contextTools = { ...(await client.tools()) };
    delete contextTools.initial_context;
    if (!contextTools.groq_query) {
      throw new AppError(
        "INTERNAL_ERROR",
        "Sanity Context did not expose its required GROQ query tool.",
        502,
      );
    }
    const threadId = safeConversationId(body.id);
    const modelId = process.env.ANTHROPIC_MODEL ?? DEFAULT_ANTHROPIC_MODEL;
    const messages = body.messages as UIMessage[];
    const now = new Date();
    const agent = createFlightConciergeAgent({
      contextTools,
      initialContext,
      userId: user.userId,
      hasSeatSelectionDiscount: user.hasSeatSelectionDiscount,
      modelId,
      now,
      queryContext: (query, signal) =>
        client.callTool({
          name: "groq_query",
          arguments: { query },
          options: { signal, timeout: 20_000, maxTotalTimeout: 45_000 },
        }),
      onFinish: async ({ text, usage }) => {
        await Promise.allSettled([
          closeMcpClient(),
          saveSanitizedConversation({
            threadId,
            inputMessages: body.messages,
            assistantText: text,
            modelId,
            usage,
          }),
        ]);
      },
    });
    const result = await agent.stream({
      messages: await convertToModelMessages(messages),
      abortSignal: request.signal,
    });
    const response = result.toUIMessageStreamResponse({
      originalMessages: messages,
      onError: (error) => {
        console.error("Concierge stream failed", safeStreamErrorDiagnostic(error));
        void closeMcpClient();
        return "The concierge stream ended unexpectedly. Please try again.";
      },
    });
    return withMcpCleanup(response, closeMcpClient);
  } catch (error) {
    await closeMcpClient();
    return toErrorResponse(error);
  }
}

function safeStreamErrorDiagnostic(error: unknown): {
  name: string;
  message: string;
  statusCode?: number;
  code?: string;
} {
  const record = error && typeof error === "object"
    ? (error as Record<string, unknown>)
    : null;
  const rawMessage = error instanceof Error
    ? error.message
    : typeof record?.message === "string"
      ? record.message
      : "Unknown stream error";
  const statusCode = typeof record?.statusCode === "number"
    ? record.statusCode
    : typeof record?.status === "number"
      ? record.status
      : undefined;
  const code = typeof record?.code === "string" ? record.code : undefined;
  return {
    name: error instanceof Error ? error.name : "UnknownError",
    message: redactDiagnostic(rawMessage).slice(0, 1_000),
    ...(statusCode === undefined ? {} : { statusCode }),
    ...(code === undefined ? {} : { code }),
  };
}

function redactDiagnostic(value: string): string {
  return value
    .replace(/(?:sk-ant-|sk-|Bearer\s+)[A-Za-z0-9._-]+/gi, "[redacted]")
    .replace(/[\r\n]+/g, " ");
}

function withMcpCleanup(response: Response, close: () => Promise<void>): Response {
  if (!response.body) return response;
  const reader = response.body.getReader();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const chunk = await reader.read();
        if (chunk.done) {
          await close();
          controller.close();
          return;
        }
        controller.enqueue(chunk.value);
      } catch (error) {
        await close();
        controller.error(error);
      }
    },
    async cancel(reason) {
      await close();
      await reader.cancel(reason).catch(() => undefined);
    },
  });
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}
