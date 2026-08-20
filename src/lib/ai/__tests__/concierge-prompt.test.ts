import {describe, expect, it, vi} from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/bookings", () => ({getCheckoutSummary: vi.fn(), holdRoundTrip: vi.fn()}));
vi.mock("@/lib/search", () => ({
  compareCabinFares: vi.fn(),
  renderRoundTripOptions: vi.fn(),
}));
vi.mock("@/lib/seats", () => ({getLiveSeatOptions: vi.fn(), quoteRoundTrip: vi.fn()}));

import {buildConciergeSystemPrompt} from "@/lib/ai/concierge";

describe("flight concierge prompt", () => {
  it("requires the semantic Context to hard-GROQ sequence and keeps a missing-return request useful", () => {
    const prompt = buildConciergeSystemPrompt(
      "schema reference",
      "2026-08-19T10:15:00.000Z",
    );

    expect(prompt).toContain("Current UTC instant: 2026-08-19T10:15:00.000Z");
    expect(prompt).toContain("Every flight discovery must use search_context_flights");
    expect(prompt).toContain("Sanity Context semantic search");
    expect(prompt).toMatch(/hard GROQ query through Sanity\s+Context/);
    expect(prompt).toContain('pass dateMode "relative-days" and daysFromToday N');
    expect(prompt).toContain("origin airport's timezone");
    expect(prompt).toContain("omit cabinClass");
    expect(prompt).toContain("still discover and render the matching");
    expect(prompt).toContain("Then ask for the return date");
    expect(prompt).toContain("call get_live_seat_options");
    expect(prompt).toMatch(/Never use context_catalog_query\s+to discover flights/);
  });
});
