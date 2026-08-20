import {describe, expect, it, vi} from "vitest";

vi.mock("server-only", () => ({}));

import {
  buildHardFlightQuery,
  buildSemanticAirportQuery,
  searchContextFlights,
  type ContextFlightSearchInput,
} from "@/lib/ai/context-flight-search";
import {
  initialContextUrl,
  semanticContextMcpUrl,
} from "@/lib/ai/initial-context";

function contextPayload(result: unknown[]) {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({
          meta: {resultCount: result.length, returnedCount: result.length},
          result,
        }),
      },
    ],
    isError: false,
  };
}

const london = {
  _id: "airport.lhr",
  iataCode: "LHR",
  name: "London Heathrow Airport",
  city: "London",
  country: "United Kingdom",
  timezone: "Europe/London",
  _score: 12.4,
};

const paris = {
  _id: "airport.cdg",
  iataCode: "CDG",
  name: "Paris Charles de Gaulle Airport",
  city: "Paris",
  country: "France",
  timezone: "Europe/Paris",
  _score: 13.1,
};

describe("Sanity Context semantic and hard-filter flight discovery", () => {
  it("resolves cities semantically, anchors relative dates in the origin timezone, and hard-filters the cheapest flight", async () => {
    const queries: string[] = [];
    const input: ContextFlightSearchInput = {
      originIntent: "London",
      destinationIntent: "Paris",
      dateMode: "relative-days",
      daysFromToday: 2,
      targetDepartureLocalTime: "09:00",
      timeToleranceMinutes: 90,
      seatPreference: "window",
      limit: 6,
    };

    const result = await searchContextFlights({
      input,
      now: new Date("2026-08-19T23:30:00.000Z"),
      queryContext: async (query) => {
        queries.push(query);
        if (query.includes('semanticSimilarity("London airport")')) {
          return contextPayload([london]);
        }
        if (query.includes('semanticSimilarity("Paris airport")')) {
          return contextPayload([paris]);
        }
        return contextPayload([
          {
            _id: "flight.demo.lhr-cdg.20260822.0900",
            flightNumber: "SC301",
            departureAt: "2026-08-22T08:00:00.000Z",
            arrivalAt: "2026-08-22T09:20:00.000Z",
            departureLocalDate: "2026-08-22",
            arrivalLocalDate: "2026-08-22",
            durationMinutes: 80,
            operationalStatus: "scheduled",
            origin: {...london, _score: undefined},
            destination: {...paris, _score: undefined},
            fare: {
              cabinClass: "economy",
              baseFareMinor: 8900,
              currency: "USD",
              remainingSeats: 104,
            },
          },
        ]);
      },
    });

    expect(queries).toHaveLength(3);
    expect(queries[0]).toContain('text::semanticSimilarity("London airport")');
    expect(queries[1]).toContain('text::semanticSimilarity("Paris airport")');
    expect(queries[2]).toContain('departureLocalDate == "2026-08-22"');
    expect(queries[2]).toContain('origin._ref in ["airport.lhr"]');
    expect(queries[2]).toContain('destination._ref in ["airport.cdg"]');
    expect(queries[2]).toContain(
      'dateTime(departureAt) >= dateTime("2026-08-22T06:30:00.000Z")',
    );
    expect(queries[2]).toContain(
      'dateTime(departureAt) <= dateTime("2026-08-22T09:30:00.000Z")',
    );
    expect(queries[2]).toContain(
      'order(math::min(cabinFares[remainingSeats > 0 && currency == "USD"].baseFareMinor) asc',
    );
    expect(result.source).toBe("sanity-context");
    expect(result.filters).toMatchObject({
      originLocalToday: "2026-08-20",
      departureLocalDate: "2026-08-22",
      targetDepartureLocalTime: "09:00",
      cabinClass: "cheapest-available",
      seatPreference: "window",
    });
    expect(result.flights).toEqual([
      expect.objectContaining({
        id: "flight.demo.lhr-cdg.20260822.0900",
        flightNumber: "SC301",
        route: "LHR → CDG",
        departureTime: "09:00",
        cabinClass: "economy",
        baseFareMinor: 8900,
      }),
    ]);
    expect(result.status).toEqual({
      airportResolution: "London (LHR) → Paris (CDG)",
      hardFilters: "2026-08-22 around 09:00, cheapest available cabin",
      matchCount: 1,
    });
  });

  it("keeps cabin and budget constraints inside the hard GROQ filter", () => {
    const query = buildHardFlightQuery({
      originIds: ["airport.lhr"],
      destinationIds: ["airport.cdg"],
      departureLocalDate: "2026-08-21",
      earliestDepartureAt: "2026-08-21T06:30:00.000Z",
      latestDepartureAt: "2026-08-21T09:30:00.000Z",
      cabinClass: "business",
      maximumBaseFareMinor: 50_000,
      limit: 3,
    });

    expect(query).toContain('salesStatus == "open"');
    expect(query).toContain('operationalStatus in ["scheduled", "delayed"]');
    expect(query).toContain('cabinClass == "business"');
    expect(query).toContain("baseFareMinor <= 50000");
    expect(query).toContain("count(cabinFares[");
    expect(query).toContain("[0...3]");
  });

  it("uses semantic ranking plus exact keyword boosting for city and airport intents", () => {
    const query = buildSemanticAirportQuery('London "all airports"');
    expect(query).toContain('_type == "airport" && active == true');
    expect(query).toContain("text::semanticSimilarity");
    expect(query).toContain("text::query");
    expect(query).toContain("[_score > 0]");
    expect(query).toContain("order(_score desc)");
    expect(query).toContain('London \\"all airports\\"');
  });
});

describe("semantic Context endpoint URLs", () => {
  it("forces embeddings for both the MCP and initial-context endpoints", () => {
    const base =
      "https://api.sanity.io/v2026-03-03/context/mcp/project/production/flight-concierge?embeddings=false&perspective=published";
    expect(semanticContextMcpUrl(base)).toBe(
      "https://api.sanity.io/v2026-03-03/context/mcp/project/production/flight-concierge?embeddings=true&perspective=published",
    );
    expect(initialContextUrl(base)).toBe(
      "https://api.sanity.io/v2026-03-03/context/mcp/project/production/flight-concierge/initial-context?embeddings=true&perspective=published",
    );
  });
});
