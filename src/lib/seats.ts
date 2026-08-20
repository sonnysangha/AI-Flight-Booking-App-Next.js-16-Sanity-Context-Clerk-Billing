import "server-only";

import { AppError } from "@/lib/errors";
import { calculateQuote, lockQuote, seatFeeFromPolicy } from "@/lib/pricing";
import type { FlightRecord, SeatStateRecord } from "@/lib/records";
import {
  AIRCRAFT_CABIN_ORDER,
  assertSeatInCabin,
  buildCabinSections,
  effectiveSeatAvailability,
  isExpiredHold,
  isSeatSelectable,
  seatAriaLabel,
} from "@/lib/seat-layout";
import { seatStateDocumentId } from "@/lib/ids";
import {
  getFarePolicy,
  getFlightDirect,
  getFlightsDirectByIds,
  getSeatClaimsForFlightDirect,
  getSeatStatesDirect,
} from "@/lib/sanity/repository";
import type {
  AircraftSeat,
  CabinClass,
  ItinerarySelection,
  LiveSeatOptionsInput,
  LiveSeatOptionsResponse,
  SeatMapResponse,
  SeatView,
} from "@/lib/types";

export async function getSeatMap(
  flightId: string,
  selectedCabin: CabinClass,
  now = new Date(),
): Promise<SeatMapResponse> {
  const flight = await getFlightDirect(flightId);
  if (!flight || flight.salesStatus !== "open") {
    throw new AppError("NOT_FOUND", "Flight is not open for seat selection.", 404);
  }
  const [claims, policy] = await Promise.all([
    getSeatClaimsForFlightDirect(flightId),
    getFarePolicy(flight.farePolicyId),
  ]);
  const seats = mergeSeatClaimsIntoLayout({
    flight,
    claims,
    selectedCabin,
    seatFeeRules: policy.seatFeeRules,
    now,
  });
  const startingFares = Object.fromEntries(
    flight.cabinFares.map((fare) => [fare.cabinClass, fare.baseFareMinor]),
  );
  return {
    flight: {
      id: flight._id,
      flightNumber: flight.flightNumber,
      origin: flight.origin,
      destination: flight.destination,
      departureAt: flight.departureAt,
      arrivalAt: flight.arrivalAt,
      aircraftName: flight.aircraftName,
    },
    cabinClass: selectedCabin,
    cabinOrder: AIRCRAFT_CABIN_ORDER,
    cabins: buildCabinSections({ seats, selectedCabin, startingFares }),
    generatedAt: now.toISOString(),
  };
}

export function mergeSeatClaimsIntoLayout(options: {
  flight: FlightRecord;
  claims: SeatStateRecord[];
  selectedCabin: CabinClass;
  seatFeeRules: Parameters<typeof seatFeeFromPolicy>[1];
  now: Date;
}): SeatView[] {
  const claimsById = new Map(options.claims.map((claim) => [claim._id, claim]));
  return options.flight.seatLayoutSnapshot.map((seat) =>
    toSeatView(
      seat,
      claimsById.get(seatStateDocumentId(options.flight._id, seat.seatCode)) ?? null,
      options.selectedCabin,
      options.now,
      seatFeeFromPolicy(seat, options.seatFeeRules),
    ),
  );
}

export async function getLiveSeatOptions(
  input: LiveSeatOptionsInput,
  now = new Date(),
): Promise<LiveSeatOptionsResponse> {
  const seatMap = await getSeatMap(input.flightId, input.cabinClass, now);
  const selected = seatMap.cabins.find((section) => section.cabinClass === input.cabinClass);
  const available = (selected?.seats ?? []).filter((seat) => seat.available);
  const matching = available
    .filter((seat) => !input.preference || seat.position === input.preference)
    .filter(
      (seat) =>
        input.maximumSeatFeeMinor === undefined || seat.seatFeeMinor <= input.maximumSeatFeeMinor,
    )
    .sort(
      (left, right) =>
        left.seatFeeMinor - right.seatFeeMinor ||
        left.row - right.row ||
        left.seatCode.localeCompare(right.seatCode),
    );
  const recommendations = matching.slice(0, 3);
  return {
    flightId: input.flightId,
    flight: seatMap.flight,
    cabinClass: input.cabinClass,
    ...(input.preference ? { preference: input.preference } : {}),
    totalAvailable: available.length,
    matchingAvailable: matching.length,
    moreAvailable: Math.max(0, matching.length - recommendations.length),
    recommendations,
  };
}

export async function quoteItinerary(input: {
  selection: ItinerarySelection;
  hasSeatSelectionDiscount: boolean;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const selectedLegs = input.selection.tripType === "round-trip"
    ? [input.selection.outbound, input.selection.inbound]
    : [input.selection.outbound];
  const flights = await getFlightsDirectByIds(selectedLegs.map((leg) => leg.flightId));
  const seats = flights.map((flight, index) =>
    findSeat(flight, selectedLegs[index].seatCode, input.selection.cabinClass),
  );
  const states = await getSeatStatesDirect(
    flights.map((flight, index) => seatStateDocumentId(flight._id, seats[index].seatCode)),
  );
  flights.forEach((_, index) => {
    assertSeatAvailable(seats[index], states[index], input.selection.cabinClass, now);
  });
  const fares = flights.map((flight) => requireCabinFare(flight, input.selection.cabinClass));
  if (flights.some((flight) => flight.farePolicyId !== flights[0].farePolicyId)) {
    throw new AppError(
      "CONFLICT",
      "The selected flights use different fare policies and cannot share one locked quote.",
      409,
    );
  }
  const policy = await getFarePolicy(flights[0].farePolicyId);
  const lockedUntil = new Date(now.getTime() + 10 * 60 * 1_000).toISOString();
  const breakdown = calculateQuote({
    tripType: input.selection.tripType,
    cabinClass: input.selection.cabinClass,
    outboundBaseFareMinor: fares[0].baseFareMinor,
    ...(input.selection.tripType === "round-trip"
      ? { inboundBaseFareMinor: fares[1].baseFareMinor }
      : {}),
    outboundSeatFeeMinor: seatFeeFromPolicy(seats[0], policy.seatFeeRules),
    ...(input.selection.tripType === "round-trip"
      ? { inboundSeatFeeMinor: seatFeeFromPolicy(seats[1], policy.seatFeeRules) }
      : {}),
    hasSeatSelectionDiscount: input.hasSeatSelectionDiscount,
    proDiscountRate: policy.proSeatDiscountRate,
  });
  return lockQuote(breakdown, {
    farePolicyRevision: policy._rev,
    outboundFlightRevision: flights[0]._rev,
    ...(input.selection.tripType === "round-trip"
      ? { inboundFlightRevision: flights[1]._rev }
      : {}),
    quotedAt: now.toISOString(),
    lockedUntil,
  });
}

export async function quoteRoundTrip(input: {
  cabinClass: CabinClass;
  outboundFlightId: string;
  inboundFlightId: string;
  outboundSeatCode: string;
  inboundSeatCode: string;
  hasSeatSelectionDiscount: boolean;
  now?: Date;
}) {
  return quoteItinerary({
    selection: {
      tripType: "round-trip",
      cabinClass: input.cabinClass,
      outbound: { flightId: input.outboundFlightId, seatCode: input.outboundSeatCode },
      inbound: { flightId: input.inboundFlightId, seatCode: input.inboundSeatCode },
    },
    hasSeatSelectionDiscount: input.hasSeatSelectionDiscount,
    now: input.now,
  });
}

export function findSeat(flight: FlightRecord, seatCode: string, cabinClass: CabinClass) {
  const seat = flight.seatLayoutSnapshot.find(
    (candidate) => candidate.seatCode.toUpperCase() === seatCode.toUpperCase(),
  );
  if (!seat) throw new AppError("NOT_FOUND", `Seat ${seatCode} does not exist on this flight.`, 404);
  assertSeatInCabin(seat, cabinClass);
  return seat;
}

export function assertSeatAvailable(
  seat: AircraftSeat,
  state: SeatStateRecord | null,
  cabinClass: CabinClass,
  now: Date,
): void {
  if (seat.cabinClass !== cabinClass || (state && state.cabinClass !== cabinClass)) {
    throw new AppError("BAD_REQUEST", "The selected seat is in a different cabin.", 400);
  }
  if (seat.blocked || state?.blocked || state?.status === "blocked") {
    throw new AppError("SEAT_UNAVAILABLE", `Seat ${seat.seatCode} is blocked.`, 409);
  }
  if (state?.status === "booked") {
    throw new AppError("SEAT_UNAVAILABLE", `Seat ${seat.seatCode} is already booked.`, 409);
  }
  if (state?.status === "held" && !isExpiredHold(state.holdExpiresAt, now)) {
    throw new AppError("SEAT_UNAVAILABLE", `Seat ${seat.seatCode} is currently held.`, 409);
  }
}

export function requireCabinFare(flight: FlightRecord, cabinClass: CabinClass) {
  if (
    flight.salesStatus !== "open" ||
    !["scheduled", "delayed"].includes(flight.operationalStatus)
  ) {
    throw new AppError("NOT_FOUND", "The selected flight is no longer open for sale.", 404);
  }
  const fare = flight.cabinFares.find(
    (candidate) => candidate.cabinClass === cabinClass && candidate.remainingSeats > 0,
  );
  if (!fare) {
    throw new AppError("NOT_FOUND", `The selected flight is not selling ${cabinClass}.`, 404);
  }
  return fare;
}

function toSeatView(
  seat: AircraftSeat,
  state: SeatStateRecord | null,
  selectedCabin: CabinClass,
  now: Date,
  policySeatFeeMinor: number,
): SeatView {
  const availability = effectiveSeatAvailability(seat, state, now);
  const activeHold = availability === "held";
  const result: SeatView = {
    ...seat,
    availability,
    available: availability === "available",
    selectable: isSeatSelectable(seat.cabinClass, selectedCabin, availability),
    seatFeeMinor: policySeatFeeMinor,
    ariaLabel: "",
    ...(activeHold && state?.holdExpiresAt ? { holdExpiresAt: state.holdExpiresAt } : {}),
  };
  result.ariaLabel = seatAriaLabel(result);
  return result;
}
