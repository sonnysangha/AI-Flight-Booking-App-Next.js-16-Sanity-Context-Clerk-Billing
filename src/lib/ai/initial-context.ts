import "server-only";

import { AppError } from "@/lib/errors";

let cachedInitialContext: string | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

export function initialContextUrl(mcpUrl: string): string {
  const url = new URL(semanticContextMcpUrl(mcpUrl));
  url.pathname = `${url.pathname.replace(/\/$/, "")}/initial-context`;
  return url.toString();
}

export function semanticContextMcpUrl(mcpUrl: string): string {
  const url = new URL(mcpUrl);
  if (
    url.protocol !== "https:" ||
    (url.hostname !== "api.sanity.io" && !url.hostname.endsWith(".sanity.io"))
  ) {
    throw new AppError(
      "CONFIGURATION_REQUIRED",
      "SANITY_CONTEXT_MCP_URL must be an HTTPS Sanity Context endpoint.",
      503,
    );
  }
  if (!url.pathname.includes("/context/mcp/")) {
    throw new AppError(
      "CONFIGURATION_REQUIRED",
      "SANITY_CONTEXT_MCP_URL must use the current /context/mcp/ endpoint.",
      503,
    );
  }
  url.searchParams.set("embeddings", "true");
  return url.toString();
}

export async function fetchInitialContext(mcpUrl: string, token: string): Promise<string> {
  if (cachedInitialContext && Date.now() - cacheTimestamp <= CACHE_TTL_MS) {
    return cachedInitialContext;
  }
  const response = await fetch(initialContextUrl(mcpUrl), {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new AppError(
      "INTERNAL_ERROR",
      `Sanity Context initial context returned ${response.status}.`,
      502,
    );
  }
  cachedInitialContext = await response.text();
  cacheTimestamp = Date.now();
  return cachedInitialContext;
}
