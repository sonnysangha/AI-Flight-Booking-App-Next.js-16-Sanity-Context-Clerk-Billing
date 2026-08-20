import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const patch = {
    set: vi.fn(),
    unset: vi.fn(),
    commit: vi.fn(),
  };
  patch.set.mockReturnValue(patch);
  patch.unset.mockReturnValue(patch);
  return {
    patch,
    fetch: vi.fn(),
    mutate: vi.fn(),
    saveConversation: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@sanity/context/insights", () => ({
  generateConversationId: (agentId: string, threadId: string) => `doc.${agentId}.${threadId}`,
  saveConversation: mocks.saveConversation,
}));
vi.mock("@/lib/sanity/client", () => ({
  hasSanityWriteCredentials: () => true,
  writeClient: {
    fetch: mocks.fetch,
    mutate: mocks.mutate,
    patch: vi.fn(() => mocks.patch),
  },
}));

import {
  INSIGHTS_SLOT_COUNT,
  insightsSlotThreadId,
  saveSanitizedConversation,
} from "@/lib/insights";

const NOW = new Date("2026-09-01T12:00:00.000Z");
const EMPTY_POOL = {
  slotCount: 0,
  legacyCount: 0,
  legacy: [],
  expiredSlots: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetch.mockResolvedValue(EMPTY_POOL);
  mocks.mutate.mockResolvedValue({});
  mocks.patch.set.mockReturnValue(mocks.patch);
  mocks.patch.unset.mockReturnValue(mocks.patch);
  mocks.patch.commit.mockResolvedValue({});
  mocks.saveConversation.mockImplementation(({ threadId }: { threadId: string }) =>
    Promise.resolve(`doc.flight-concierge.${threadId}`),
  );
});

function save(threadId: string) {
  return saveSanitizedConversation({
    threadId,
    inputMessages: [{ role: "user", content: "Business to London" }],
    assistantText: "Here are two options.",
    modelId: "claude-sonnet-5",
    now: NOW,
  });
}

describe("bounded Context Insights persistence", () => {
  it("maps every conversation into a fixed privacy-preserving 250-slot namespace", () => {
    const slots = new Set(
      Array.from({ length: 10_000 }, (_, index) =>
        insightsSlotThreadId(`conversation_${index.toString(16).padStart(32, "0")}`),
      ),
    );

    expect(slots.size).toBeLessThanOrEqual(INSIGHTS_SLOT_COUNT);
    expect([...slots].every((slot) => /^flight-concierge-slot-\d{3}$/.test(slot))).toBe(true);
    expect([...slots]).not.toContain("conversation_00000000000000000000000000000000");
  });

  it("collapses concurrent colliding saves onto one official document ID", async () => {
    let first = "";
    let second = "";
    const seen = new Map<string, string>();
    for (let index = 0; index < 1_000; index += 1) {
      const candidate = `conversation_${index.toString(16).padStart(32, "0")}`;
      const slot = insightsSlotThreadId(candidate);
      const collision = seen.get(slot);
      if (collision) {
        first = collision;
        second = candidate;
        break;
      }
      seen.set(slot, candidate);
    }
    expect(first).toBeTruthy();

    await Promise.all([save(first), save(second)]);

    const calls = mocks.saveConversation.mock.calls.map(([options]) => options.threadId);
    expect(calls).toHaveLength(2);
    expect(new Set(calls).size).toBe(1);
    expect(mocks.patch.set).toHaveBeenCalledTimes(2);
    expect(mocks.patch.unset).toHaveBeenCalledWith([
      "coreMetrics",
      "classifiedAt",
      "classificationError",
      "tokenUsage",
    ]);
  });

  it("revision-prunes expired slots and legacy IDs before saving", async () => {
    mocks.fetch
      .mockResolvedValueOnce({
        slotCount: 1,
        legacyCount: 1,
        legacy: [{ _id: "legacy", _rev: "legacy-rev" }],
        expiredSlots: [{ _id: "slot", _rev: "slot-rev" }],
      })
      .mockResolvedValueOnce(EMPTY_POOL);

    await save("conversation_0123456789abcdef0123456789abcdef");

    expect(mocks.mutate).toHaveBeenCalledTimes(2);
    const operations = mocks.mutate.mock.calls.flatMap(([items]) => items);
    expect(operations).toHaveLength(2);
    expect(operations.every((operation) => operation.delete.query.includes("_rev == $revision"))).toBe(
      true,
    );
    expect(mocks.saveConversation).toHaveBeenCalledTimes(1);
    expect(mocks.patch.set).toHaveBeenCalledWith({
      startedAt: NOW.toISOString(),
      messagesUpdatedAt: NOW.toISOString(),
      retentionExpiresAt: "2026-10-01T12:00:00.000Z",
      conversationSharingEnabled: false,
    });
  });

  it("fails closed and skips telemetry when the pool cannot be proven safe", async () => {
    mocks.fetch.mockRejectedValue(new Error("quota unavailable"));

    await save("conversation_0123456789abcdef0123456789abcdef");

    expect(mocks.saveConversation).not.toHaveBeenCalled();
    expect(mocks.patch.set).not.toHaveBeenCalled();
  });
});
