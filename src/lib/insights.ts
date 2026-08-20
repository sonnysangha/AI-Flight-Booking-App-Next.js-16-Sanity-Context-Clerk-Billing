import "server-only";

import { createHash } from "node:crypto";

import {
  generateConversationId,
  saveConversation,
  type Message,
} from "@sanity/context/insights";

import { randomConversationId } from "@/lib/ids";
import { sanitizeInsightText, sanitizedTextMessages } from "@/lib/insights-sanitizer";
import { hasSanityWriteCredentials, writeClient } from "@/lib/sanity/client";

const INSIGHTS_AGENT_ID = "flight-concierge";
const INSIGHTS_DOCUMENT_TYPE = "sanity.agentContextConversation";
export const INSIGHTS_SLOT_COUNT = 250;
const INSIGHTS_SLOT_PREFIX = "flight-concierge-slot-";
const CLEANUP_BATCH_SIZE = 100;
const MAX_CLEANUP_PASSES = 20;
const RETENTION_MS = 30 * 24 * 60 * 60 * 1_000;

const INSIGHTS_SLOT_THREAD_IDS = Array.from(
  { length: INSIGHTS_SLOT_COUNT },
  (_, index) => `${INSIGHTS_SLOT_PREFIX}${String(index).padStart(3, "0")}`,
);
const INSIGHTS_SLOT_DOCUMENT_IDS = INSIGHTS_SLOT_THREAD_IDS.map((threadId) =>
  generateConversationId(INSIGHTS_AGENT_ID, threadId),
);

const INSIGHTS_POOL_STATE_QUERY = /* groq */ `
  {
    "slotCount": count(*[
      _type == $documentType &&
      agentId == $agentId &&
      _id in $slotDocumentIds
    ]),
    "legacyCount": count(*[
      _type == $documentType &&
      agentId == $agentId &&
      !(_id in $slotDocumentIds)
    ]),
    "legacy": *[
      _type == $documentType &&
      agentId == $agentId &&
      !(_id in $slotDocumentIds)
    ] | order(_createdAt asc)[0...100]{_id, _rev},
    "expiredSlots": *[
      _type == $documentType &&
      agentId == $agentId &&
      _id in $slotDocumentIds &&
      (
        retentionExpiresAt <= $now ||
        (!defined(retentionExpiresAt) && _createdAt <= $cutoff)
      )
    ] | order(coalesce(retentionExpiresAt, _createdAt) asc)[0...100]{_id, _rev}
  }
`;

type RevisionedDocument = { _id: string; _rev: string };
type InsightsPoolState = {
  slotCount: number;
  legacyCount: number;
  legacy: RevisionedDocument[];
  expiredSlots: RevisionedDocument[];
};

export function safeConversationId(candidate?: string): string {
  if (
    candidate &&
    (/^conversation_[a-f0-9]{32}$/i.test(candidate) ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        candidate,
      ))
  ) {
    return candidate;
  }
  return randomConversationId();
}

/** Maps an opaque application thread to one of 250 privacy-preserving Insights slots. */
export function insightsSlotThreadId(threadId: string): string {
  const hash = createHash("sha256").update(threadId).digest();
  const slot = hash.readUInt32BE(0) % INSIGHTS_SLOT_COUNT;
  return INSIGHTS_SLOT_THREAD_IDS[slot];
}

export async function saveSanitizedConversation(options: {
  threadId: string;
  inputMessages: unknown[];
  assistantText: string;
  modelId: string;
  usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
  now?: Date;
}): Promise<void> {
  if (!hasSanityWriteCredentials()) return;
  const history: Message[] = sanitizedTextMessages(options.inputMessages);
  const assistantText = sanitizeInsightText(options.assistantText);
  const messages: Message[] = assistantText
    ? [...history, { role: "assistant", content: assistantText }]
    : history;
  if (!messages.length) return;

  try {
    const now = options.now ?? new Date();
    if (!(await ensureInsightsSlotPool(now))) return;
    const slotThreadId = insightsSlotThreadId(options.threadId);
    const documentId = await saveConversation({
      client: writeClient,
      agentId: INSIGHTS_AGENT_ID,
      threadId: slotThreadId,
      messages,
      modelProvider: "anthropic",
      modelId: options.modelId,
      tokenUsage: options.usage,
    });
    // A bounded slot may previously have represented another conversation.
    // Clear every derived classifier field and move the observation timestamp
    // forward so Insights never shows stale sentiment/content gaps while the
    // new sanitized turn waits through the classifier cooldown.
    const unsetFields = ["coreMetrics", "classifiedAt", "classificationError"];
    if (!options.usage) unsetFields.push("tokenUsage");
    await writeClient
      .patch(documentId)
      .set({
        startedAt: now.toISOString(),
        messagesUpdatedAt: now.toISOString(),
        retentionExpiresAt: new Date(now.getTime() + RETENTION_MS).toISOString(),
        conversationSharingEnabled: false,
      })
      .unset(unsetFields)
      .commit({ visibility: "sync" });
  } catch (error) {
    console.error("Failed to save sanitized Sanity Context Insights conversation", error);
  }
}

/**
 * Removes legacy unbounded IDs before enabling the fixed pool and prunes expired
 * slots with revision-conditional mutations. Once legacyCount is zero, concurrent
 * writers can create only the 250 whitelisted official Insights document IDs.
 */
export async function ensureInsightsSlotPool(now: Date): Promise<boolean> {
  try {
    const parameters = {
      documentType: INSIGHTS_DOCUMENT_TYPE,
      agentId: INSIGHTS_AGENT_ID,
      slotDocumentIds: INSIGHTS_SLOT_DOCUMENT_IDS,
      now: now.toISOString(),
      cutoff: new Date(now.getTime() - RETENTION_MS).toISOString(),
    };

    for (let pass = 0; pass < MAX_CLEANUP_PASSES; pass += 1) {
      const state = await writeClient.fetch<InsightsPoolState>(
        INSIGHTS_POOL_STATE_QUERY,
        parameters,
      );
      if (!isValidPoolState(state) || state.slotCount > INSIGHTS_SLOT_COUNT) return false;

      if (state.expiredSlots.length) {
        await deleteRevisionGuardedConversations(state.expiredSlots, parameters, "expired-slot");
      }
      if (state.legacyCount === 0) return true;
      if (state.legacy.length === 0) return false;
      await deleteRevisionGuardedConversations(state.legacy, parameters, "legacy");
    }
  } catch (error) {
    console.error("Skipped Context Insights because the fixed slot pool could not be verified", error);
  }
  return false;
}

function isValidPoolState(value: InsightsPoolState): boolean {
  return (
    Boolean(value) &&
    Number.isSafeInteger(value.slotCount) &&
    value.slotCount >= 0 &&
    Number.isSafeInteger(value.legacyCount) &&
    value.legacyCount >= 0 &&
    Array.isArray(value.legacy) &&
    Array.isArray(value.expiredSlots) &&
    value.legacy.length <= CLEANUP_BATCH_SIZE &&
    value.expiredSlots.length <= CLEANUP_BATCH_SIZE
  );
}

async function deleteRevisionGuardedConversations(
  documents: RevisionedDocument[],
  parameters: {
    documentType: string;
    agentId: string;
    slotDocumentIds: string[];
    now: string;
    cutoff: string;
  },
  kind: "legacy" | "expired-slot",
): Promise<void> {
  await writeClient.mutate(
    documents.map((document) => ({
      delete: {
        query:
          kind === "legacy"
            ? `*[
                _id == $id && _rev == $revision &&
                _type == $documentType && agentId == $agentId &&
                !(_id in $slotDocumentIds)
              ]._id`
            : `*[
                _id == $id && _rev == $revision &&
                _type == $documentType && agentId == $agentId &&
                _id in $slotDocumentIds &&
                (
                  retentionExpiresAt <= $now ||
                  (!defined(retentionExpiresAt) && _createdAt <= $cutoff)
                )
              ]._id`,
        params: {
          ...parameters,
          id: document._id,
          revision: document._rev,
        },
      },
    })),
    { visibility: "sync" },
  );
}
