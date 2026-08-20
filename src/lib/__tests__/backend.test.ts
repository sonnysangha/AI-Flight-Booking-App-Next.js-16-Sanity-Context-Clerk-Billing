import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  addCalendarDays,
  buildFlexibleDates,
  departureMatchesTimeBand,
  ensureInboundAfterOutbound,
  flexibleDateRange,
} from "@/lib/dates";
import { demoFlightsForSearch } from "@/lib/demo-data";
import { AppError } from "@/lib/errors";
import { bookingDocumentId, seatStateDocumentId } from "@/lib/ids";
import { overlayLiveRemainingSeats } from "@/lib/inventory";
import { sanitizeInsightText, sanitizedTextMessages } from "@/lib/insights-sanitizer";
import { calculateQuote, seatFeeFromPolicy } from "@/lib/pricing";
import type { SeatStateRecord } from "@/lib/records";
import {
  AIRCRAFT_CABIN_ORDER,
  assertSeatInCabin,
  buildFixedAircraftLayout,
  effectiveSeatAvailability,
  isSeatSelectable,
  seatFeeMinor,
} from "@/lib/seat-layout";
import type { FlightOption, FlightSearchInput } from "@/lib/types";
import { flightSearchInputSchema, holdRoundTripInputSchema } from "@/lib/validation";

describe("fixed three-cabin aircraft", () => {
  const layout = buildFixedAircraftLayout();

  it("renders First, Business, then Economy with the promised row counts", () => {
    expect(AIRCRAFT_CABIN_ORDER).toEqual(["first", "business", "economy"]);
    expect(layout).toHaveLength(136);
    expect(layout.filter((seat) => seat.cabinClass === "first")).toHaveLength(8);
    expect(layout.filter((seat) => seat.cabinClass === "business")).toHaveLength(20);
    expect(layout.filter((seat) => seat.cabinClass === "economy")).toHaveLength(108);
    expect([...new Set(layout.map((seat) => seat.cabinClass))]).toEqual([
      "first",
      "business",
      "economy",
    ]);
  });

  it("uses 1-2-1, 2-2, and 3-3 row layouts with stable seat labels", () => {
    expect(layout.filter((seat) => seat.row === 1).map((seat) => seat.seatCode)).toEqual([
      "1A",
      "1D",
      "1G",
      "1K",
    ]);
    expect(layout.filter((seat) => seat.row === 3).map((seat) => seat.seatCode)).toEqual([
      "3A",
      "3C",
      "3D",
      "3F",
    ]);
    expect(layout.filter((seat) => seat.row === 12).map((seat) => seat.seatCode)).toEqual([
      "12A",
      "12B",
      "12C",
      "12D",
      "12E",
      "12F",
    ]);
  });

  it("only makes an available seat in the selected cabin selectable", () => {
    expect(isSeatSelectable("business", "business", "available")).toBe(true);
    expect(isSeatSelectable("economy", "business", "available")).toBe(false);
    expect(isSeatSelectable("business", "business", "held")).toBe(false);
    expect(isSeatSelectable("business", "business", "booked")).toBe(false);
  });

  it("rejects a Business booking that supplies an Economy seat", () => {
    const economySeat = layout.find((seat) => seat.seatCode === "12A")!;
    expect(() => assertSeatInCabin(economySeat, "business")).toThrowError(AppError);
    expect(() => assertSeatInCabin(economySeat, "business")).toThrow(
      "Seat 12A belongs to economy, not business.",
    );
  });

  it("treats expired holds as available without waiting for cleanup", () => {
    const seat = layout[0];
    expect(
      effectiveSeatAvailability(
        seat,
        { status: "held", holdExpiresAt: "2026-08-19T09:59:59.000Z" },
        new Date("2026-08-19T10:00:00.000Z"),
      ),
    ).toBe("available");
    expect(
      effectiveSeatAvailability(
        seat,
        { status: "held", holdExpiresAt: "2026-08-19T10:10:00.000Z" },
        new Date("2026-08-19T10:00:00.000Z"),
      ),
    ).toBe("held");
    expect(
      effectiveSeatAvailability(
        seat,
        { status: "held", holdExpiresAt: "not-a-date" },
        new Date("2026-08-19T10:00:00.000Z"),
      ),
    ).toBe("held");
    expect(
      effectiveSeatAvailability(
        seat,
        { status: "held" },
        new Date("2026-08-19T10:00:00.000Z"),
      ),
    ).toBe("held");
  });
});

describe("seat fees and Pro quote math", () => {
  const layout = buildFixedAircraftLayout();

  it("matches all three editable demo fee schedules", () => {
    expect(seatFeeMinor(layout.find((seat) => seat.seatCode === "12B")!)).toBe(500);
    expect(seatFeeMinor(layout.find((seat) => seat.seatCode === "12C")!)).toBe(1_000);
    expect(seatFeeMinor(layout.find((seat) => seat.seatCode === "12A")!)).toBe(1_200);
    expect(seatFeeMinor(layout.find((seat) => seat.seatCode === "8A")!)).toBe(2_500);
    expect(seatFeeMinor(layout.find((seat) => seat.seatCode === "3C")!)).toBe(2_000);
    expect(seatFeeMinor(layout.find((seat) => seat.seatCode === "3A")!)).toBe(3_000);
    expect(seatFeeMinor(layout.find((seat) => seat.seatCode === "1D")!)).toBe(3_500);
    expect(seatFeeMinor(layout.find((seat) => seat.seatCode === "1A")!)).toBe(4_500);
  });

  it("uses the active Sanity policy rule instead of a deployed hardcoded amount", () => {
    const windowSuite = layout.find((seat) => seat.seatCode === "1A")!;
    expect(
      seatFeeFromPolicy(windowSuite, [
        {
          cabinClass: "first",
          position: "window",
          product: "suite",
          feeMinor: 6_250,
        },
      ]),
    ).toBe(6_250);
  });

  it.each([
    ["economy", 1_200, 2_500, 740],
    ["business", 3_000, 2_000, 1_000],
    ["first", 4_500, 3_500, 1_600],
  ] as const)("discounts only %s seat fees by 20%%", (cabinClass, outboundFee, inboundFee, discount) => {
    const quote = calculateQuote({
      cabinClass,
      outboundBaseFareMinor: 100_000,
      inboundBaseFareMinor: 120_000,
      outboundSeatFeeMinor: outboundFee,
      inboundSeatFeeMinor: inboundFee,
      hasSeatSelectionDiscount: true,
    });
    expect(quote.baseFareMinor).toBe(220_000);
    expect(quote.proDiscountMinor).toBe(discount);
    expect(quote.totalMinor).toBe(220_000 + outboundFee + inboundFee - discount);
  });

  it("never discounts base fares for a non-Pro or Pro quote", () => {
    const standard = calculateQuote({
      cabinClass: "business",
      outboundBaseFareMinor: 100_000,
      inboundBaseFareMinor: 120_000,
      outboundSeatFeeMinor: 3_000,
      inboundSeatFeeMinor: 2_000,
      hasSeatSelectionDiscount: false,
    });
    expect(standard.proDiscountMinor).toBe(0);
    expect(standard.baseFareMinor).toBe(220_000);
    expect(standard.totalMinor).toBe(225_000);
  });
});

describe("round-trip dates and timezones", () => {
  it("validates local dates and round-trip ordering", () => {
    expect(
      flightSearchInputSchema.safeParse({
        originIata: "dxb",
        destinationIata: "lhr",
        departDate: "2026-08-21",
        returnDate: "2026-08-20",
        cabinClass: "economy",
      }).success,
    ).toBe(false);
    expect(
      flightSearchInputSchema.safeParse({
        originIata: "dxb",
        destinationIata: "dxb",
        departDate: "2026-08-21",
        returnDate: "2026-08-22",
        cabinClass: "economy",
      }).success,
    ).toBe(false);
    expect(addCalendarDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("builds a seven-day strip with explicit empty days", () => {
    expect(flexibleDateRange("2026-08-19")).toEqual([
      "2026-08-16",
      "2026-08-17",
      "2026-08-18",
      "2026-08-19",
      "2026-08-20",
      "2026-08-21",
      "2026-08-22",
    ]);
    const dates = buildFlexibleDates("2026-08-19", [] as FlightOption[]);
    expect(dates).toHaveLength(7);
    expect(dates.every((date) => date.flightCount === 0 && date.fromFareMinor === null)).toBe(true);
  });

  it("uses the origin timezone across London's DST transition", () => {
    expect(departureMatchesTimeBand("2026-03-29T05:30:00.000Z", "Europe/London", "morning")).toBe(
      true,
    );
    expect(
      departureMatchesTimeBand("2026-03-29T11:30:00.000Z", "Europe/London", "afternoon"),
    ).toBe(true);
    expect(
      ensureInboundAfterOutbound("2026-03-29T11:00:00.000Z", "2026-03-29T11:00:00.000Z"),
    ).toBe(false);
  });

  it("generates cabin-specific demo fares for both route directions", () => {
    const input: FlightSearchInput = {
      tripType: "round-trip",
      originIata: "DXB",
      destinationIata: "LHR",
      departDate: "2026-08-20",
      returnDate: "2026-08-27",
      cabinClass: "business",
    };
    const flights = demoFlightsForSearch(input);
    const outbound = flights.find(
      (flight) => flight.origin.iata === "DXB" && flight.departureLocalDate === "2026-08-20",
    )!;
    expect(outbound.cabinFares.map((fare) => fare.cabinClass)).toEqual([
      "first",
      "business",
      "economy",
    ]);
    expect(outbound.cabinFares[0].baseFareMinor).toBeGreaterThan(
      outbound.cabinFares[1].baseFareMinor,
    );
    expect(outbound.cabinFares[1].baseFareMinor).toBeGreaterThan(
      outbound.cabinFares[2].baseFareMinor,
    );
  });
});

describe("idempotency and privacy helpers", () => {
  it("generates deterministic IDs without embedding the Clerk user ID", () => {
    const first = bookingDocumentId("user_private123", "request_12345678");
    const retry = bookingDocumentId("user_private123", "request_12345678");
    const other = bookingDocumentId("user_private123", "request_87654321");
    expect(first).toBe(retry);
    expect(first).not.toBe(other);
    expect(first).not.toContain("user_private123");
  });

  it("matches the Studio seed's deterministic flight-seat ID formula", () => {
    const expected = createHash("sha256")
      .update("flight.demo:12A")
      .digest("hex")
      .slice(0, 40);
    expect(seatStateDocumentId("flight.demo", "12a")).toBe(`seatState.${expected}`);
  });

  it("requires a stable request ID and a single cabin across both legs", () => {
    expect(
      holdRoundTripInputSchema.safeParse({
        requestId: "short",
        selection: {
          cabinClass: "business",
          outbound: { flightId: "a", seatCode: "3A" },
          inbound: { flightId: "b", seatCode: "3F" },
        },
      }).success,
    ).toBe(false);
  });
});

describe("sparse live capacity overlay", () => {
  it("derives cabin remaining counts from claims instead of stale seeded values", () => {
    const flight = demoFlightsForSearch({
      tripType: "round-trip",
      originIata: "DXB",
      destinationIata: "LHR",
      departDate: "2026-09-02",
      returnDate: "2026-09-05",
      cabinClass: "economy",
    }).find(
      (candidate) =>
        candidate.origin.iata === "DXB" && candidate.departureLocalDate === "2026-09-02",
    )!;
    const claim = (
      seatCode: string,
      status: SeatStateRecord["status"],
      holdExpiresAt?: string,
    ): SeatStateRecord => {
      const seat = flight.seatLayoutSnapshot.find((candidate) => candidate.seatCode === seatCode)!;
      return {
        _id: seatStateDocumentId(flight._id, seatCode),
        _rev: `rev-${seatCode}`,
        _type: "seatState",
        flightId: flight._id,
        seatCode,
        cabinClass: seat.cabinClass,
        row: seat.row,
        column: seat.column,
        position: seat.position,
        product: seat.product,
        status,
        seatFeeMinor: 0,
        inventoryRevision: flight.inventoryRevision,
        updatedAt: "2026-09-01T00:00:00.000Z",
        holdExpiresAt,
      };
    };
    const [live] = overlayLiveRemainingSeats(
      [flight],
      [
        claim("1A", "booked"),
        claim("3A", "held", "2026-09-01T00:05:00.000Z"),
        claim("12A", "held", "2026-08-31T23:59:59.000Z"),
      ],
      new Date("2026-09-01T00:00:00.000Z"),
    );

    expect(
      Object.fromEntries(live.cabinFares.map((fare) => [fare.cabinClass, fare.remainingSeats])),
    ).toEqual({ first: 7, business: 19, economy: 108 });
  });
});

describe("sanitized Context Insights", () => {
  it("removes identifiers and sensitive travel or payment details", () => {
    const sanitized = sanitizeInsightText(
      "Email me at guest@example.com; user_private123; booking.abcdef0123456789; card 4111 1111 1111 1111; passport: X1234567.",
    );
    expect(sanitized).not.toContain("guest@example.com");
    expect(sanitized).not.toContain("user_private123");
    expect(sanitized).not.toContain("abcdef0123456789");
    expect(sanitized).not.toContain("4111 1111 1111 1111");
    expect(sanitized).not.toContain("X1234567");
  });

  it("keeps only user and assistant text and excludes every tool payload", () => {
    const messages = sanitizedTextMessages([
      { role: "user", parts: [{ type: "text", text: "Find Business to London" }] },
      {
        role: "assistant",
        parts: [
          { type: "text", text: "Here are two flights." },
          { type: "tool-render_round_trip_options", output: { bookingId: "secret" } },
        ],
      },
      { role: "tool", content: '{"bookingId":"secret"}' },
    ]);
    expect(messages).toEqual([
      { role: "user", content: "Find Business to London" },
      { role: "assistant", content: "Here are two flights." },
    ]);
  });
});
