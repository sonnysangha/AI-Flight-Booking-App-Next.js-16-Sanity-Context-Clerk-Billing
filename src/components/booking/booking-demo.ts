import type {
  CabinClass,
  FlightOption,
  LockedQuote,
  SeatView,
  TripSegment,
} from "@/lib/types";
import { calculateQuote, lockQuote } from "@/lib/pricing";
import type { ResultLeg } from "./booking-config";
import type { BookingState } from "./booking-state";

export function buildDemoQuote(
  state: BookingState,
  expiresAt: string,
  hasProDiscount: boolean,
): LockedQuote {
  const outbound = state.selectedFlights.outbound!;
  const inbound = state.selectedFlights.inbound;
  const outboundSeat = state.selectedSeats.outbound!;
  const inboundSeat = state.selectedSeats.inbound;
  const breakdown = calculateQuote({
    tripType: state.form.tripType,
    cabinClass: state.form.cabinClass,
    outboundBaseFareMinor: outbound.baseFareMinor,
    inboundBaseFareMinor: inbound?.baseFareMinor,
    outboundSeatFeeMinor: outboundSeat.seatFeeMinor,
    inboundSeatFeeMinor: inboundSeat?.seatFeeMinor,
    hasSeatSelectionDiscount: hasProDiscount,
  });

  return lockQuote(breakdown, {
    farePolicyRevision: "demo-ui",
    outboundFlightRevision: outbound.revision,
    inboundFlightRevision: inbound?.revision,
    quotedAt: new Date().toISOString(),
    lockedUntil: expiresAt,
  });
}

export function toTripSegment(
  direction: ResultLeg,
  flight: FlightOption,
  seat: SeatView,
  cabinClass: CabinClass,
): TripSegment {
  return {
    direction,
    flightId: flight.id,
    flightNumber: flight.flightNumber,
    flightRevision: flight.revision,
    origin: flight.origin,
    destination: flight.destination,
    departureAt: flight.departureAt,
    arrivalAt: flight.arrivalAt,
    departureLocalDate: flight.departureLocalDate,
    arrivalLocalDate: flight.arrivalLocalDate,
    departureLocalTime: flight.departureLocalTime,
    arrivalLocalTime: flight.arrivalLocalTime,
    cabinClass,
    seatCode: seat.seatCode,
    seatPosition: seat.position,
    seatProduct: seat.product,
  };
}
