export type SanitizedInsightMessage = {
  role: "user" | "assistant";
  content: string;
};

const MAX_MESSAGE_LENGTH = 4_000;
const MAX_MESSAGES = 24;

export function sanitizeInsightText(value: string): string {
  return value
    .replace(/\b(?:user|org|sess|booking|ticket)_[A-Za-z0-9_-]{6,}\b/gi, "[identifier removed]")
    .replace(/\b(?:booking|ticket)\.[a-f0-9]{12,}\b/gi, "[identifier removed]")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi, "[identifier removed]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email removed]")
    .replace(/\b(?:\+?\d[\s().-]*){8,15}\b/g, "[phone removed]")
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, "[payment details removed]")
    .replace(/\b(passport|card number|cvv|cvc|billing address)\s*[:#-]?\s*[^,.\n]+/gi, "$1 [removed]")
    .replace(/\b(?:sk-ant|sk-proj|sk_live|sk_test)_[A-Za-z0-9_-]+\b/g, "[secret removed]")
    .slice(0, MAX_MESSAGE_LENGTH)
    .trim();
}

export function sanitizedTextMessages(messages: unknown[]): SanitizedInsightMessage[] {
  return messages
    .flatMap((message): SanitizedInsightMessage[] => {
      if (!message || typeof message !== "object") return [];
      const candidate = message as {
        role?: unknown;
        content?: unknown;
        parts?: unknown;
      };
      if (candidate.role !== "user" && candidate.role !== "assistant") return [];
      const text = extractText(candidate);
      const sanitized = sanitizeInsightText(text);
      return sanitized ? [{ role: candidate.role, content: sanitized }] : [];
    })
    .slice(-MAX_MESSAGES);
}

function extractText(message: { content?: unknown; parts?: unknown }): string {
  if (typeof message.content === "string") return message.content;
  if (!Array.isArray(message.parts)) return "";
  return message.parts
    .filter(
      (part): part is { type: "text"; text: string } =>
        Boolean(
          part &&
            typeof part === "object" &&
            (part as { type?: unknown }).type === "text" &&
            typeof (part as { text?: unknown }).text === "string",
        ),
    )
    .map((part) => part.text)
    .join("\n");
}

