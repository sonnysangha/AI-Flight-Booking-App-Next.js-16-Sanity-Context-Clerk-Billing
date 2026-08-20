import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next-sanity", () => ({ defineQuery: (query: string) => query }));
vi.mock("@/lib/auth", () => ({
  requireProConciergeUser: vi.fn(async () => ({
    userId: "user_live_context_verification",
    hasSeatSelectionDiscount: true,
  })),
}));
vi.mock("@/lib/insights", () => ({
  safeConversationId: () => "live-context-verification",
  saveSanitizedConversation: vi.fn(async () => undefined),
}));

const runLive = process.env.LIVE_CONCIERGE === "1";

describe.runIf(runLive)("live Pro concierge", () => {
  it(
    "handles the London-to-Paris relative-date, time, price, and window-seat brief",
    async () => {
      const { POST } = await import("@/app/api/concierge/route");
      const response = await POST(
        new Request("http://localhost/api/concierge", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            id: "live-context-verification",
            messages: [
              {
                id: "live-user-message",
                role: "user",
                parts: [
                  {
                    type: "text",
                    text: "I need a flight in 2 days time, early morning 9am from London to Paris, window seat preferred, cheapest ticket available",
                  },
                ],
              },
            ],
          }),
        }),
      );

      expect(response.status).toBe(200);
      const stream = await response.text();
      expect(stream).toContain("search_context_flights");
      expect(stream).toContain("flight.demo.lhr-cdg.20260821");
      expect(stream).toContain("get_live_seat_options");
      expect(stream).toContain("window");
      expect(stream.toLocaleLowerCase("en")).toMatch(/return date|return flight/);
    },
    120_000,
  );
});
