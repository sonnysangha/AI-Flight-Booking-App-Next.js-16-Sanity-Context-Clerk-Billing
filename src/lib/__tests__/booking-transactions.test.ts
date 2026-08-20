import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const patchBuilder = {
    ifRevisionId: vi.fn(),
    set: vi.fn(),
    unset: vi.fn(),
    commit: vi.fn(),
  };
  patchBuilder.ifRevisionId.mockReturnValue(patchBuilder);
  patchBuilder.set.mockReturnValue(patchBuilder);
  patchBuilder.unset.mockReturnValue(patchBuilder);

  const transaction = {
    patch: vi.fn(),
    create: vi.fn(),
    commit: vi.fn(),
  };
  transaction.patch.mockReturnValue(transaction);
  transaction.create.mockReturnValue(transaction);

  return {
    patchBuilder,
    transaction,
    getBookingDirect: vi.fn(),
    getFarePolicy: vi.fn(),
    getFlightsDirect: vi.fn(),
    getSeatClaimsForFlightDirect: vi.fn(),
    getSeatStatePairDirect: vi.fn(),
    getTicketDirect: vi.fn(),
    cleanupAbandonedBookings: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/booking-retention", () => ({
  cleanupAbandonedBookings: mocks.cleanupAbandonedBookings,
}));
vi.mock("@/lib/sanity/client", () => ({
  hasSanityWriteCredentials: () => true,
  writeClient: {
    transaction: vi.fn(() => mocks.transaction),
    patch: vi.fn(() => mocks.patchBuilder),
  },
}));
vi.mock("@/lib/sanity/repository", () => ({
  getBookingDirect: mocks.getBookingDirect,
  getFarePolicy: mocks.getFarePolicy,
  getFlightsDirect: mocks.getFlightsDirect,
  getFlightsDirectByIds: mocks.getFlightsDirect,
  getSeatClaimsForFlightDirect: mocks.getSeatClaimsForFlightDirect,
  getSeatStatePairDirect: mocks.getSeatStatePairDirect,
  getSeatStatesDirect: mocks.getSeatStatePairDirect,
  getTicketDirect: mocks.getTicketDirect,
}));

import { confirmDemoBooking, getCheckoutSummary, holdRoundTrip } from "@/lib/bookings";
import { demoFlightsForSearch } from "@/lib/demo-data";
import { seatStateDocumentId } from "@/lib/ids";
import { lockQuote, calculateQuote } from "@/lib/pricing";
import type {
  BookingLegRecord,
  BookingRecord,
  SeatStateRecord,
  TicketRecord,
  TicketSegmentRecord,
} from "@/lib/records";
import { DEMO_SEAT_FEE_RULES } from "@/lib/seat-layout";
import { mergeSeatClaimsIntoLayout } from "@/lib/seats";
import type { FlightSearchInput } from "@/lib/types";

const NOW = new Date("2026-09-01T00:00:00.000Z");
const SEARCH: FlightSearchInput = {
  tripType: "round-trip",
  originIata: "DXB",
  destinationIata: "LHR",
  departDate: "2026-09-02",
  returnDate: "2026-09-05",
  cabinClass: "business",
};
const FLIGHTS = demoFlightsForSearch(SEARCH);
const OUTBOUND = FLIGHTS.find(
  (flight) => flight.origin.iata === "DXB" && flight.departureLocalDate === SEARCH.departDate,
)!;
const INBOUND = FLIGHTS.find(
  (flight) => flight.origin.iata === "LHR" && flight.departureLocalDate === SEARCH.returnDate,
)!;

function seatState(
  flightId: string,
  seatCode: string,
  overrides: Partial<SeatStateRecord> = {},
): SeatStateRecord {
  const seat = (flightId === OUTBOUND._id ? OUTBOUND : INBOUND).seatLayoutSnapshot.find(
    (candidate) => candidate.seatCode === seatCode,
  )!;
  return {
    _id: seatStateDocumentId(flightId, seatCode),
    _rev: `rev-${flightId}-${seatCode}`,
    _type: "seatState",
    flight: { _type: "reference", _ref: flightId },
    flightId,
    seatCode,
    cabinClass: seat.cabinClass,
    row: seat.row,
    column: seat.column,
    position: seat.position,
    product: seat.product,
    status: "available",
    seatFeeMinor: 0,
    inventoryRevision: "inventory-v1",
    updatedAt: NOW.toISOString(),
    ...overrides,
  };
}

const QUOTE = lockQuote(
  calculateQuote({
    cabinClass: "business",
    outboundBaseFareMinor: 100_000,
    inboundBaseFareMinor: 110_000,
    outboundSeatFeeMinor: 3_000,
    inboundSeatFeeMinor: 3_000,
    hasSeatSelectionDiscount: true,
  }),
  {
    farePolicyRevision: "policy-rev",
    outboundFlightRevision: OUTBOUND._rev,
    inboundFlightRevision: INBOUND._rev,
    quotedAt: NOW.toISOString(),
    lockedUntil: "2026-09-01T00:10:00.000Z",
  },
);

function leg(
  direction: "outbound" | "inbound",
  flight: typeof OUTBOUND,
  seatCode: string,
): BookingLegRecord {
  const seat = flight.seatLayoutSnapshot.find((candidate) => candidate.seatCode === seatCode)!;
  return {
    _type: "bookingLegSnapshot",
    direction,
    flight: { _type: "reference", _ref: flight._id },
    flightId: flight._id,
    flightRevision: flight._rev,
    flightNumber: flight.flightNumber,
    originIata: flight.origin.iata,
    destinationIata: flight.destination.iata,
    departureAt: flight.departureAt,
    arrivalAt: flight.arrivalAt,
    departureLocalDate: flight.departureLocalDate,
    arrivalLocalDate: flight.arrivalLocalDate,
    cabinClass: "business",
    seatStateId: seatStateDocumentId(flight._id, seatCode),
    seatCode,
    seatPosition: seat.position,
    seatProduct: seat.product,
    baseFareMinor: 100_000,
    seatFeeMinor: 3_000,
  };
}

function booking(status: "held" | "confirmed", expiresAt = "2026-09-01T00:10:00.000Z") {
  return {
    _id: "booking.test",
    _rev: "booking-rev",
    _type: "booking",
    ownerClerkUserId: "user_test",
    ownerKey: "owner-key",
    requestId: "request_12345678",
    status,
    tripType: "round-trip",
    cabinClass: "business",
    outbound: leg("outbound", OUTBOUND, "3A"),
    inbound: leg("inbound", INBOUND, "3F"),
    quote: QUOTE,
    farePolicyRevision: QUOTE.farePolicyRevision,
    proAtQuote: true,
    holdExpiresAt: expiresAt,
    createdAt: NOW.toISOString(),
    paymentState: status === "confirmed" ? "succeeded" : "pending",
    ...(status === "confirmed"
      ? {
          passenger: { _type: "passenger" as const, fullName: "Demo Traveller" },
          ticket: { _type: "reference" as const, _ref: "ticket.test" },
          confirmedAt: NOW.toISOString(),
        }
      : {}),
  } satisfies BookingRecord;
}

function ticket(): TicketRecord {
  const confirmed = booking("confirmed");
  return {
    _id: "ticket.test",
    _rev: "ticket-rev",
    _type: "ticket",
    ownerClerkUserId: "user_test",
    booking: { _type: "reference", _ref: confirmed._id },
    bookingId: confirmed._id,
    ticketNumber: "FB-TEST",
    issuedAt: NOW.toISOString(),
    passengerFullName: "Demo Traveller",
    tripType: "round-trip",
    cabinClass: "business",
    segments: [ticketSegment(confirmed.outbound), ticketSegment(confirmed.inbound)],
    quote: QUOTE,
  };
}

function ticketSegment(legSnapshot: BookingLegRecord): TicketSegmentRecord {
  return {
    _key: legSnapshot.direction,
    _type: "ticketSegmentSnapshot",
    direction: legSnapshot.direction,
    flightId: legSnapshot.flightId,
    flightRevision: legSnapshot.flightRevision,
    flightNumber: legSnapshot.flightNumber,
    originIata: legSnapshot.originIata,
    destinationIata: legSnapshot.destinationIata,
    departureAt: legSnapshot.departureAt,
    arrivalAt: legSnapshot.arrivalAt,
    departureLocalDate: legSnapshot.departureLocalDate,
    arrivalLocalDate: legSnapshot.arrivalLocalDate,
    cabinClass: legSnapshot.cabinClass,
    seatCode: legSnapshot.seatCode,
    seatPosition: legSnapshot.seatPosition,
    seatProduct: legSnapshot.seatProduct,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.patchBuilder.ifRevisionId.mockReturnValue(mocks.patchBuilder);
  mocks.patchBuilder.set.mockReturnValue(mocks.patchBuilder);
  mocks.patchBuilder.unset.mockReturnValue(mocks.patchBuilder);
  mocks.transaction.patch.mockReturnValue(mocks.transaction);
  mocks.transaction.create.mockReturnValue(mocks.transaction);
  mocks.transaction.commit.mockReset().mockResolvedValue({});
  mocks.getBookingDirect.mockReset().mockResolvedValue(null);
  mocks.cleanupAbandonedBookings.mockReset().mockResolvedValue(0);
  mocks.getTicketDirect.mockReset().mockResolvedValue(null);
  mocks.getFlightsDirect.mockResolvedValue([OUTBOUND, INBOUND]);
  mocks.getSeatStatePairDirect.mockReset().mockResolvedValue([null, null]);
  mocks.getFarePolicy.mockResolvedValue({
    _id: "fare-policy.demo-v1",
    _rev: "policy-rev",
    _type: "farePolicy",
    currency: "USD",
    revision: "policy-v1",
    proSeatDiscountRate: 0.2,
    proSeatDiscountPercent: 20,
    seatFeeRules: DEMO_SEAT_FEE_RULES,
  });
});

describe("atomic sparse-claim booking regressions", () => {
  it("returns normal seat-unavailable when concurrent deterministic claim creation conflicts", async () => {
    mocks.transaction.commit.mockRejectedValue({ statusCode: 409 });

    const action = holdRoundTrip({
      input: {
        requestId: "request_12345678",
        selection: {
          cabinClass: "business",
          outbound: { flightId: OUTBOUND._id, seatCode: "3A" },
          inbound: { flightId: INBOUND._id, seatCode: "3F" },
        },
      },
      userId: "user_test",
      hasSeatSelectionDiscount: true,
      now: NOW,
    });

    await expect(action).rejects.toMatchObject({
      code: "SEAT_UNAVAILABLE",
      status: 409,
    });
    expect(mocks.transaction.patch).not.toHaveBeenCalled();
    expect(mocks.transaction.create).toHaveBeenCalledTimes(3);
    expect(mocks.transaction.commit).toHaveBeenCalledTimes(1);
  });

  it("atomically creates two complete deterministic claims plus the booking when both seats are absent", async () => {
    const result = await holdRoundTrip({
      input: {
        requestId: "request_sparse_123",
        selection: {
          cabinClass: "business",
          outbound: { flightId: OUTBOUND._id, seatCode: "3A" },
          inbound: { flightId: INBOUND._id, seatCode: "3F" },
        },
      },
      userId: "user_test",
      hasSeatSelectionDiscount: true,
      now: NOW,
    });

    expect(result.expiresAt).toBe("2026-09-01T00:10:00.000Z");
    expect(mocks.transaction.create).toHaveBeenCalledTimes(3);
    for (const [flight, seatCode, index] of [
      [OUTBOUND, "3A", 0],
      [INBOUND, "3F", 1],
    ] as const) {
      expect(mocks.transaction.create.mock.calls[index][0]).toMatchObject({
        _id: seatStateDocumentId(flight._id, seatCode),
        _type: "seatState",
        flight: { _type: "reference", _ref: flight._id },
        flightId: flight._id,
        seatCode,
        cabinClass: "business",
        status: "held",
        inventoryRevision: flight.inventoryRevision,
        updatedAt: NOW.toISOString(),
        holdExpiresAt: result.expiresAt,
      });
    }
    expect(mocks.transaction.commit).toHaveBeenCalledTimes(1);
  });

  it("revision-patches an expired claim while creating the other absent leg", async () => {
    const expired = seatState(OUTBOUND._id, "3A", {
      status: "held",
      heldByBookingId: "booking.old",
      holdOwnerKey: "owner-old",
      holdExpiresAt: "2026-08-31T23:59:59.000Z",
    });
    mocks.getSeatStatePairDirect.mockResolvedValue([expired, null]);

    await holdRoundTrip({
      input: {
        requestId: "request_takeover_123",
        selection: {
          cabinClass: "business",
          outbound: { flightId: OUTBOUND._id, seatCode: "3A" },
          inbound: { flightId: INBOUND._id, seatCode: "3F" },
        },
      },
      userId: "user_test",
      hasSeatSelectionDiscount: false,
      now: NOW,
    });

    expect(mocks.transaction.patch).toHaveBeenCalledTimes(1);
    expect(mocks.patchBuilder.ifRevisionId).toHaveBeenCalledWith(expired._rev);
    expect(mocks.transaction.create).toHaveBeenCalledTimes(2);
    expect(mocks.transaction.commit).toHaveBeenCalledTimes(1);
  });

  it("returns the same active idempotent hold and rejects that request after expiry", async () => {
    const active = booking("held");
    mocks.getBookingDirect.mockResolvedValue(active);
    await expect(
      holdRoundTrip({
        input: {
          requestId: active.requestId,
          selection: {
            cabinClass: "business",
            outbound: { flightId: OUTBOUND._id, seatCode: "3A" },
            inbound: { flightId: INBOUND._id, seatCode: "3F" },
          },
        },
        userId: "user_test",
        hasSeatSelectionDiscount: true,
        now: NOW,
      }),
    ).resolves.toMatchObject({ bookingId: active._id, quote: active.quote });
    expect(mocks.transaction.commit).not.toHaveBeenCalled();

    mocks.getBookingDirect.mockResolvedValue(
      booking("held", "2026-08-31T23:59:59.000Z"),
    );
    await expect(
      holdRoundTrip({
        input: {
          requestId: active.requestId,
          selection: {
            cabinClass: "business",
            outbound: { flightId: OUTBOUND._id, seatCode: "3A" },
            inbound: { flightId: INBOUND._id, seatCode: "3F" },
          },
        },
        userId: "user_test",
        hasSeatSelectionDiscount: true,
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "HOLD_EXPIRED", status: 409 });
  });

  it("rejects an idempotency key reused for a different selection, including after a 409 retry", async () => {
    const active = booking("held");
    mocks.getBookingDirect.mockResolvedValue(active);
    await expect(
      holdRoundTrip({
        input: {
          requestId: active.requestId,
          selection: {
            cabinClass: "business",
            outbound: { flightId: OUTBOUND._id, seatCode: "3C" },
            inbound: { flightId: INBOUND._id, seatCode: "3F" },
          },
        },
        userId: "user_test",
        hasSeatSelectionDiscount: true,
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
    expect(mocks.getFlightsDirect).not.toHaveBeenCalled();

    mocks.getBookingDirect.mockReset().mockResolvedValueOnce(null).mockResolvedValueOnce(active);
    mocks.transaction.commit.mockRejectedValueOnce({ statusCode: 409 });
    await expect(
      holdRoundTrip({
        input: {
          requestId: active.requestId,
          selection: {
            cabinClass: "business",
            outbound: { flightId: OUTBOUND._id, seatCode: "3C" },
            inbound: { flightId: INBOUND._id, seatCode: "3F" },
          },
        },
        userId: "user_test",
        hasSeatSelectionDiscount: true,
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("fails closed when a held seat or booking has a malformed expiry", async () => {
    mocks.getSeatStatePairDirect.mockResolvedValue([
      seatState(OUTBOUND._id, "3A", {
        status: "held",
        heldByBookingId: "booking.other",
        holdExpiresAt: "not-a-date",
      }),
      null,
    ]);
    await expect(
      holdRoundTrip({
        input: {
          requestId: "request_bad_expiry",
          selection: {
            cabinClass: "business",
            outbound: { flightId: OUTBOUND._id, seatCode: "3A" },
            inbound: { flightId: INBOUND._id, seatCode: "3F" },
          },
        },
        userId: "user_test",
        hasSeatSelectionDiscount: true,
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "SEAT_UNAVAILABLE", status: 409 });

    mocks.getBookingDirect.mockResolvedValue(booking("held", "not-a-date"));
    await expect(
      confirmDemoBooking({
        input: {
          bookingId: "booking.test",
          passenger: { fullName: "Demo Traveller" },
          paymentScenario: "success",
        },
        userId: "user_test",
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "HOLD_EXPIRED", status: 409 });
  });

  it("makes repeat confirmation idempotent without issuing a second ticket transaction", async () => {
    const confirmed = booking("confirmed");
    const issued = ticket();
    mocks.getBookingDirect.mockResolvedValue(confirmed);
    mocks.getTicketDirect.mockResolvedValue(issued);

    const input = {
      bookingId: confirmed._id,
      passenger: { fullName: "Demo Traveller" },
      paymentScenario: "success" as const,
    };
    const first = await confirmDemoBooking({ input, userId: "user_test", now: NOW });
    const retry = await confirmDemoBooking({ input, userId: "user_test", now: NOW });

    expect(first).toEqual(retry);
    expect(first).toMatchObject({ status: "confirmed", bookingId: confirmed._id });
    expect(mocks.transaction.commit).not.toHaveBeenCalled();
  });

  it("hides another user's held booking from checkout", async () => {
    mocks.getBookingDirect.mockResolvedValue(booking("held"));
    await expect(
      getCheckoutSummary({ bookingId: "booking.test", userId: "user_other", now: NOW }),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    expect(mocks.getFlightsDirect).not.toHaveBeenCalled();
  });

  it("overlays sparse claims onto all 136 layout seats and counts expired holds as available", () => {
    const claims = [
      seatState(OUTBOUND._id, "1A", { status: "booked", bookingId: "booking.first" }),
      seatState(OUTBOUND._id, "3A", {
        status: "held",
        heldByBookingId: "booking.business",
        holdExpiresAt: "2026-09-01T00:05:00.000Z",
      }),
      seatState(OUTBOUND._id, "12A", {
        status: "held",
        heldByBookingId: "booking.expired",
        holdExpiresAt: "2026-08-31T23:59:59.000Z",
      }),
    ];
    const seats = mergeSeatClaimsIntoLayout({
      flight: OUTBOUND,
      claims,
      selectedCabin: "economy",
      seatFeeRules: DEMO_SEAT_FEE_RULES,
      now: NOW,
    });

    expect(seats).toHaveLength(136);
    expect(seats.filter((seat) => seat.cabinClass === "first" && seat.available)).toHaveLength(7);
    expect(seats.filter((seat) => seat.cabinClass === "business" && seat.available)).toHaveLength(19);
    expect(seats.filter((seat) => seat.cabinClass === "economy" && seat.available)).toHaveLength(108);
    expect(seats.filter((seat) => seat.selectable)).toHaveLength(108);
    expect(seats.find((seat) => seat.seatCode === "12A")).toMatchObject({
      availability: "available",
      selectable: true,
    });
  });
});
