import "server-only";

import type { Transaction } from "@sanity/client";

import { cleanupAbandonedBookings } from "@/lib/booking-retention";
import { ensureInboundAfterOutbound } from "@/lib/dates";
import { AppError, isSanityConflict } from "@/lib/errors";
import {
  bookingDocumentId,
  ownerKey,
  seatStateDocumentId,
  ticketDocumentId,
  ticketNumber,
} from "@/lib/ids";
import { calculateQuote, lockQuote, seatFeeFromPolicy } from "@/lib/pricing";
import type {
  BookingLegRecord,
  BookingRecord,
  FlightRecord,
  SeatStateRecord,
  TicketRecord,
  TicketSegmentRecord,
} from "@/lib/records";
import { assertSeatAvailable, findSeat, requireCabinFare } from "@/lib/seats";
import { isActiveHold } from "@/lib/seat-layout";
import { hasSanityWriteCredentials, writeClient } from "@/lib/sanity/client";
import {
  getBookingDirect,
  getFarePolicy,
  getFlightsDirectByIds,
  getSeatStatesDirect,
  getTicketDirect,
} from "@/lib/sanity/repository";
import type {
  ConfirmDemoBookingInput,
  ConfirmDemoBookingResult,
  CheckoutSummary,
  FlightSeatSelection,
  HoldItineraryInput,
  HoldItineraryResult,
  HoldRoundTripInput,
  ItinerarySegments,
  ItinerarySelection,
  TripSegment,
  TripSummary,
  TripType,
} from "@/lib/types";

const HOLD_DURATION_MS = 10 * 60 * 1000;

export async function holdItinerary(options: {
  input: HoldItineraryInput;
  userId: string;
  hasSeatSelectionDiscount: boolean;
  now?: Date;
}): Promise<HoldItineraryResult> {
  requireWriteConfiguration();
  const now = options.now ?? new Date();
  await cleanupAbandonedBookings(now);
  const selection = normalizeSelection(options.input.selection);
  const bookingId = bookingDocumentId(options.userId, options.input.requestId);
  const existing = await getBookingDirect(bookingId);
  if (existing) return existingHoldResult(existing, options.userId, now, selection);

  const selectedLegs = selectionLegs(selection);
  const flights = await getFlightsDirectByIds(selectedLegs.map((leg) => leg.flightId));
  assertValidItinerary(selection.tripType, flights);
  const seats = flights.map((flight, index) =>
    findSeat(flight, selectedLegs[index].seatCode, selection.cabinClass),
  );
  const seatStateIds = flights.map((flight, index) =>
    seatStateDocumentId(flight._id, seats[index].seatCode),
  );
  const states = await getSeatStatesDirect(seatStateIds);
  flights.forEach((_, index) => {
    assertSeatAvailable(seats[index], states[index], selection.cabinClass, now);
  });

  const fares = flights.map((flight) => requireCabinFare(flight, selection.cabinClass));
  if (flights.some((flight) => flight.farePolicyId !== flights[0].farePolicyId)) {
    throw new AppError(
      "CONFLICT",
      "The selected flights use different fare policies and cannot share one locked quote.",
      409,
    );
  }
  const farePolicy = await getFarePolicy(flights[0].farePolicyId);
  const seatFees = seats.map((seat) => seatFeeFromPolicy(seat, farePolicy.seatFeeRules));
  const expiresAt = new Date(now.getTime() + HOLD_DURATION_MS).toISOString();
  const breakdown = calculateQuote({
    tripType: selection.tripType,
    cabinClass: selection.cabinClass,
    outboundBaseFareMinor: fares[0].baseFareMinor,
    ...(selection.tripType === "round-trip"
      ? { inboundBaseFareMinor: fares[1].baseFareMinor }
      : {}),
    outboundSeatFeeMinor: seatFees[0],
    ...(selection.tripType === "round-trip" ? { inboundSeatFeeMinor: seatFees[1] } : {}),
    hasSeatSelectionDiscount: options.hasSeatSelectionDiscount,
    proDiscountRate: farePolicy.proSeatDiscountRate,
  });
  const quote = lockQuote(breakdown, {
    farePolicyRevision: farePolicy._rev,
    outboundFlightRevision: flights[0]._rev,
    ...(selection.tripType === "round-trip"
      ? { inboundFlightRevision: flights[1]._rev }
      : {}),
    quotedAt: now.toISOString(),
    lockedUntil: expiresAt,
  });
  const snapshots = flights.map((flight, index) =>
    bookingLegSnapshot({
      direction: index === 0 ? "outbound" : "inbound",
      flight,
      seat: seats[index],
      seatStateId: seatStateIds[index],
      baseFareMinor: fares[index].baseFareMinor,
      seatFeeMinor: seatFees[index],
    }),
  );
  const userOwnerKey = ownerKey(options.userId);
  const booking: Omit<BookingRecord, "_rev"> = {
    _id: bookingId,
    _type: "booking",
    ownerClerkUserId: options.userId,
    ownerKey: userOwnerKey,
    requestId: options.input.requestId,
    status: "held",
    tripType: selection.tripType,
    cabinClass: selection.cabinClass,
    outbound: snapshots[0],
    ...(selection.tripType === "round-trip" ? { inbound: snapshots[1] } : {}),
    quote,
    farePolicyRevision: quote.farePolicyRevision,
    proAtQuote: options.hasSeatSelectionDiscount,
    holdExpiresAt: expiresAt,
    createdAt: now.toISOString(),
    paymentState: "pending",
  };

  let transaction = writeClient.transaction();
  flights.forEach((flight, index) => {
    transaction = holdSeatMutation(transaction, {
      state: states[index],
      seatStateId: seatStateIds[index],
      flightId: flight._id,
      seat: seats[index],
      bookingId,
      userOwnerKey,
      expiresAt,
      inventoryRevision: flight.inventoryRevision,
      seatFeeMinor: seatFees[index],
      updatedAt: now.toISOString(),
    });
  });
  transaction.create(booking);

  try {
    await transaction.commit({ visibility: "sync" });
  } catch (error) {
    if (!isSanityConflict(error)) throw error;
    const retry = await getBookingDirect(bookingId);
    if (retry) return existingHoldResult(retry, options.userId, now, selection);
    throw new AppError(
      "SEAT_UNAVAILABLE",
      selectedLegs.length === 1
        ? "That seat was just taken. Please choose another seat."
        : "One of those seats was just taken. Please choose another seat.",
      409,
    );
  }

  return holdResult(booking);
}

/** Compatibility function for clients that predate the explicit tripType field. */
export function holdRoundTrip(options: {
  input: HoldRoundTripInput;
  userId: string;
  hasSeatSelectionDiscount: boolean;
  now?: Date;
}): Promise<HoldItineraryResult> {
  const rawSelection = options.input.selection as ItinerarySelection;
  return holdItinerary({
    ...options,
    input: {
      requestId: options.input.requestId,
      selection: normalizeSelection(rawSelection),
    },
  });
}

export async function confirmDemoBooking(options: {
  input: ConfirmDemoBookingInput;
  userId: string;
  now?: Date;
}): Promise<ConfirmDemoBookingResult> {
  requireWriteConfiguration();
  const now = options.now ?? new Date();
  const booking = await requireOwnedBooking(options.input.bookingId, options.userId);
  if (booking.status === "confirmed") return confirmedResult(booking);
  if (!isActiveHold(booking.holdExpiresAt, now)) {
    throw new AppError("HOLD_EXPIRED", "The ten-minute seat hold has expired.", 409);
  }

  if (options.input.paymentScenario === "decline") {
    await writeClient
      .patch(booking._id)
      .ifRevisionId(booking._rev)
      .set({ paymentState: "declined" })
      .commit({ visibility: "sync" });
    return {
      status: "declined",
      bookingId: booking._id,
      seatsHeldUntil: booking.holdExpiresAt,
      message: "Demo payment declined. No card data was collected; your seats remain held until expiry.",
    };
  }

  const legs = bookingLegs(booking);
  const states = await getSeatStatesDirect(legs.map((leg) => leg.seatStateId));
  const heldStates = states.map((state) => {
    assertSeatHeldByBooking(state, booking, now);
    return state;
  });

  const ticketId = ticketDocumentId(booking._id);
  const issuedAt = now.toISOString();
  const segments = ticketSegments(booking);
  const tripType = bookingTripType(booking);
  const ticket: Omit<TicketRecord, "_rev"> = {
    _id: ticketId,
    _type: "ticket",
    ownerClerkUserId: options.userId,
    booking: { _type: "reference", _ref: booking._id },
    bookingId: booking._id,
    ticketNumber: ticketNumber(booking._id),
    issuedAt,
    passengerFullName: options.input.passenger.fullName,
    tripType,
    cabinClass: booking.cabinClass,
    segments,
    quote: booking.quote,
  };

  const transaction = writeClient.transaction();
  heldStates.forEach((state) => {
    transaction.patch(
      writeClient
        .patch(state._id)
        .ifRevisionId(state._rev)
        .set({
          status: "booked",
          bookingId: booking._id,
          inventoryRevision: state.inventoryRevision,
          updatedAt: issuedAt,
        })
        .unset(["heldByBookingId", "holdOwnerKey", "holdExpiresAt"]),
    );
  });
  transaction.patch(
    writeClient
      .patch(booking._id)
      .ifRevisionId(booking._rev)
      .set({
        status: "confirmed",
        confirmedAt: issuedAt,
        paymentState: "succeeded",
        passenger: { _type: "passenger", fullName: options.input.passenger.fullName },
        ticket: { _type: "reference", _ref: ticketId },
      }),
  );
  transaction.create(ticket);

  try {
    await transaction.commit({ visibility: "sync" });
  } catch (error) {
    if (!isSanityConflict(error)) throw error;
    const retry = await requireOwnedBooking(booking._id, options.userId);
    if (retry.status === "confirmed") return confirmedResult(retry);
    throw new AppError(
      "CONFLICT",
      "The booking changed while it was being confirmed. No payment was taken.",
      409,
    );
  }

  return {
    status: "confirmed",
    bookingId: booking._id,
    ticket: await ticketRecordToTripSummary(ticket as TicketRecord),
  };
}

export async function getCheckoutSummary(options: {
  bookingId: string;
  userId: string;
  now?: Date;
}): Promise<CheckoutSummary> {
  const now = options.now ?? new Date();
  const booking = await requireOwnedBooking(options.bookingId, options.userId);
  if (booking.status === "expired") {
    throw new AppError("HOLD_EXPIRED", "This seat hold has expired.", 409);
  }
  if (booking.status === "held" && !isActiveHold(booking.holdExpiresAt, now)) {
    throw new AppError("HOLD_EXPIRED", "The ten-minute seat hold has expired.", 409);
  }
  return {
    bookingId: booking._id,
    tripType: bookingTripType(booking),
    status: booking.status,
    cabinClass: booking.cabinClass,
    expiresAt: booking.holdExpiresAt,
    remainingSeconds: Math.max(
      0,
      Math.ceil((new Date(booking.holdExpiresAt).getTime() - now.getTime()) / 1_000),
    ),
    segments: await bookingSegments(booking),
    quote: booking.quote,
  };
}

export async function requireOwnedBooking(bookingId: string, userId: string): Promise<BookingRecord> {
  const booking = await getBookingDirect(bookingId);
  if (!booking || booking.ownerClerkUserId !== userId) {
    throw new AppError("NOT_FOUND", "Booking was not found.", 404);
  }
  return booking;
}

export async function ticketRecordToTripSummary(ticket: TicketRecord): Promise<TripSummary> {
  const tripType = ticket.tripType ?? (ticket.segments.length === 1 ? "one-way" : "round-trip");
  return {
    bookingId: ticket.bookingId || ticket.booking._ref,
    tripType,
    ticketId: ticket._id,
    ticketNumber: ticket.ticketNumber,
    status: "confirmed",
    bookedAt: ticket.issuedAt,
    passengerFullName: ticket.passengerFullName,
    cabinClass: ticket.cabinClass,
    segments: await expandTripSegments(ticket.segments),
    quote: ticket.quote,
  };
}

function holdSeatMutation(
  transaction: Transaction,
  options: {
    state: SeatStateRecord | null;
    seatStateId: string;
    flightId: string;
    seat: ReturnType<typeof findSeat>;
    bookingId: string;
    userOwnerKey: string;
    expiresAt: string;
    inventoryRevision: string;
    seatFeeMinor: number;
    updatedAt: string;
  },
): Transaction {
  const holdFields = {
    status: "held" as const,
    heldByBookingId: options.bookingId,
    holdOwnerKey: options.userOwnerKey,
    holdExpiresAt: options.expiresAt,
    seatFeeMinor: options.seatFeeMinor,
    inventoryRevision: options.inventoryRevision,
    updatedAt: options.updatedAt,
  };
  if (options.state) {
    return transaction.patch(
      writeClient
        .patch(options.state._id)
        .ifRevisionId(options.state._rev)
        .set(holdFields)
        .unset(["bookingId"]),
    );
  }
  return transaction.create({
    _id: options.seatStateId,
    _type: "seatState",
    flightId: options.flightId,
    flight: { _type: "reference", _ref: options.flightId },
    seatCode: options.seat.seatCode,
    cabinClass: options.seat.cabinClass,
    row: options.seat.row,
    column: options.seat.column,
    position: options.seat.position,
    product: options.seat.product,
    accessible: options.seat.accessible ?? false,
    blocked: options.seat.blocked ?? false,
    ...holdFields,
  });
}

function existingHoldResult(
  booking: BookingRecord,
  userId: string,
  now: Date,
  selection: ItinerarySelection,
): HoldItineraryResult {
  if (booking.ownerClerkUserId !== userId) {
    throw new AppError("FORBIDDEN", "That booking belongs to another account.", 403);
  }
  assertIdempotentSelection(booking, selection);
  if (booking.status === "held" && !isActiveHold(booking.holdExpiresAt, now)) {
    throw new AppError("HOLD_EXPIRED", "This idempotent hold request has expired.", 409);
  }
  if (booking.status === "expired") {
    throw new AppError("HOLD_EXPIRED", "This idempotent hold request has expired.", 409);
  }
  return holdResult(booking);
}

function assertIdempotentSelection(booking: BookingRecord, selection: ItinerarySelection): void {
  const bookingSelections = bookingLegs(booking);
  const selections = selectionLegs(selection);
  const matches =
    bookingTripType(booking) === selection.tripType &&
    booking.cabinClass === selection.cabinClass &&
    bookingSelections.length === selections.length &&
    bookingSelections.every(
      (leg, index) =>
        leg.flightId === selections[index].flightId &&
        leg.seatCode.toUpperCase() === selections[index].seatCode.toUpperCase(),
    );
  if (!matches) {
    throw new AppError(
      "CONFLICT",
      "That request ID was already used for a different itinerary or seat selection.",
      409,
    );
  }
}

function holdResult(
  booking: Pick<BookingRecord, "_id" | "holdExpiresAt" | "quote" | "tripType" | "inbound">,
): HoldItineraryResult {
  return {
    bookingId: booking._id,
    tripType: booking.tripType ?? (booking.inbound ? "round-trip" : "one-way"),
    expiresAt: booking.holdExpiresAt,
    quote: booking.quote,
    checkoutUrl: `/checkout?bookingId=${encodeURIComponent(booking._id)}`,
  };
}

async function confirmedResult(booking: BookingRecord): Promise<ConfirmDemoBookingResult> {
  const ticketId = booking.ticket?._ref ?? ticketDocumentId(booking._id);
  const ticket = await getTicketDirect(ticketId);
  if (!ticket || ticket.ownerClerkUserId !== booking.ownerClerkUserId) {
    throw new AppError("CONFLICT", "Confirmed booking is missing its ticket snapshot.", 409);
  }
  return {
    status: "confirmed",
    bookingId: booking._id,
    ticket: await ticketRecordToTripSummary(ticket),
  };
}

function assertSeatHeldByBooking(
  state: SeatStateRecord | null,
  booking: BookingRecord,
  now: Date,
): asserts state is SeatStateRecord {
  if (
    !state ||
    state.status !== "held" ||
    state.heldByBookingId !== booking._id ||
    state.cabinClass !== booking.cabinClass ||
    !isActiveHold(state.holdExpiresAt, now)
  ) {
    throw new AppError(
      "SEAT_UNAVAILABLE",
      "One of the held seats is no longer available for confirmation.",
      409,
    );
  }
}

function bookingLegSnapshot(options: {
  direction: "outbound" | "inbound";
  flight: FlightRecord;
  seat: ReturnType<typeof findSeat>;
  seatStateId: string;
  baseFareMinor: number;
  seatFeeMinor: number;
}): BookingLegRecord {
  return {
    _type: "bookingLegSnapshot",
    direction: options.direction,
    flight: { _type: "reference", _ref: options.flight._id },
    flightId: options.flight._id,
    flightRevision: options.flight._rev,
    flightNumber: options.flight.flightNumber,
    originIata: options.flight.origin.iata,
    destinationIata: options.flight.destination.iata,
    departureAt: options.flight.departureAt,
    arrivalAt: options.flight.arrivalAt,
    departureLocalDate: options.flight.departureLocalDate,
    arrivalLocalDate: options.flight.arrivalLocalDate,
    departureLocalTime: options.flight.departureLocalTime,
    arrivalLocalTime: options.flight.arrivalLocalTime,
    cabinClass: options.seat.cabinClass,
    seatStateId: options.seatStateId,
    seatCode: options.seat.seatCode,
    seatPosition: options.seat.position,
    seatProduct: options.seat.product,
    baseFareMinor: options.baseFareMinor,
    seatFeeMinor: options.seatFeeMinor,
  };
}

function ticketSegments(booking: BookingRecord): ItinerarySegments<TicketSegmentRecord> {
  return toItinerarySegments(bookingLegs(booking).map(ticketSegment));
}

function ticketSegment(leg: BookingLegRecord): TicketSegmentRecord {
  return {
    _key: leg.direction,
    _type: "ticketSegmentSnapshot",
    direction: leg.direction,
    flightId: leg.flightId,
    flightRevision: leg.flightRevision,
    flightNumber: leg.flightNumber,
    originIata: leg.originIata,
    destinationIata: leg.destinationIata,
    departureAt: leg.departureAt,
    arrivalAt: leg.arrivalAt,
    departureLocalDate: leg.departureLocalDate,
    arrivalLocalDate: leg.arrivalLocalDate,
    departureLocalTime: leg.departureLocalTime,
    arrivalLocalTime: leg.arrivalLocalTime,
    cabinClass: leg.cabinClass,
    seatCode: leg.seatCode,
    seatPosition: leg.seatPosition,
    seatProduct: leg.seatProduct,
  };
}

async function bookingSegments(booking: BookingRecord): Promise<ItinerarySegments<TripSegment>> {
  return expandTripSegments(ticketSegments(booking));
}

async function expandTripSegments(
  segments: ItinerarySegments<TicketSegmentRecord>,
): Promise<ItinerarySegments<TripSegment>> {
  const flights = await getFlightsDirectByIds(segments.map((segment) => segment.flightId));
  return toItinerarySegments(
    segments.map((segment, index) => expandTripSegment(segment, flights[index])),
  );
}

function expandTripSegment(segment: TicketSegmentRecord, flight: FlightRecord): TripSegment {
  return {
    direction: segment.direction,
    flightId: segment.flightId,
    flightRevision: segment.flightRevision,
    flightNumber: segment.flightNumber,
    origin: flight.origin,
    destination: flight.destination,
    departureAt: segment.departureAt,
    arrivalAt: segment.arrivalAt,
    departureLocalDate: segment.departureLocalDate,
    arrivalLocalDate: segment.arrivalLocalDate,
    departureLocalTime: segment.departureLocalTime,
    arrivalLocalTime: segment.arrivalLocalTime,
    cabinClass: segment.cabinClass,
    seatCode: segment.seatCode,
    seatPosition: segment.seatPosition,
    seatProduct: segment.seatProduct,
  };
}

function selectionLegs(selection: ItinerarySelection) {
  return selection.tripType === "round-trip"
    ? [selection.outbound, selection.inbound]
    : [selection.outbound];
}

function bookingLegs(booking: BookingRecord): ItinerarySegments<BookingLegRecord> {
  const tripType = bookingTripType(booking);
  if (tripType === "one-way") return [booking.outbound];
  if (!booking.inbound) {
    throw new AppError("CONFLICT", "Round-trip booking is missing its inbound segment.", 409);
  }
  return [booking.outbound, booking.inbound];
}

function bookingTripType(booking: BookingRecord): TripType {
  return booking.tripType ?? (booking.inbound ? "round-trip" : "one-way");
}

function normalizeSelection(selection: ItinerarySelection): ItinerarySelection {
  const legacy = selection as unknown as {
    tripType?: TripType;
    cabinClass: ItinerarySelection["cabinClass"];
    outbound: FlightSeatSelection;
    inbound?: FlightSeatSelection;
  };
  if (legacy.tripType) return selection;
  if (!legacy.inbound) {
    throw new AppError("BAD_REQUEST", "A legacy round-trip selection requires an inbound leg.", 400);
  }
  return {
    tripType: "round-trip",
    cabinClass: legacy.cabinClass,
    outbound: legacy.outbound,
    inbound: legacy.inbound,
  };
}

function assertValidItinerary(tripType: TripType, flights: FlightRecord[]): void {
  if (tripType === "one-way") {
    if (flights.length !== 1) {
      throw new AppError("BAD_REQUEST", "A one-way itinerary must contain exactly one flight.", 400);
    }
    return;
  }
  if (flights.length !== 2) {
    throw new AppError("BAD_REQUEST", "A round trip must contain exactly two flights.", 400);
  }
  const [outbound, inbound] = flights;
  if (
    outbound.origin.iata !== inbound.destination.iata ||
    outbound.destination.iata !== inbound.origin.iata
  ) {
    throw new AppError("BAD_REQUEST", "The selected flights do not form a round trip.", 400);
  }
  if (!ensureInboundAfterOutbound(outbound.arrivalAt, inbound.departureAt)) {
    throw new AppError(
      "BAD_REQUEST",
      "The return flight must depart after the outbound flight arrives.",
      400,
    );
  }
}

function toItinerarySegments<T>(items: T[]): ItinerarySegments<T> {
  if (items.length === 1) return [items[0]];
  if (items.length === 2) return [items[0], items[1]];
  throw new AppError("CONFLICT", "An itinerary must contain one or two segments.", 409);
}

function requireWriteConfiguration(): void {
  if (!hasSanityWriteCredentials()) {
    throw new AppError(
      "CONFIGURATION_REQUIRED",
      "Seat holds require SANITY_API_WRITE_TOKEN to be configured on the server.",
      503,
    );
  }
}
