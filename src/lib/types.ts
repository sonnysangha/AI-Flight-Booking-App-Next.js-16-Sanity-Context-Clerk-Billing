export const CABIN_CLASSES = ["first", "business", "economy"] as const;

export type CabinClass = (typeof CABIN_CLASSES)[number];
export type Currency = "USD";
export type TripType = "one-way" | "round-trip";
export type SeatPosition = "window" | "middle" | "aisle" | "center-suite";
export type SeatProduct = "standard" | "extra-legroom" | "lie-flat" | "suite";
export type SeatAvailability = "available" | "held" | "booked" | "blocked";

export type SeatFeeRule = {
  cabinClass: CabinClass;
  position: SeatPosition;
  product: SeatProduct;
  feeMinor: number;
  label?: string;
};

export type AirportSummary = {
  id: string;
  iata: string;
  name: string;
  city: string;
  country: string;
  timezone: string;
};

export type AircraftSeat = {
  seatCode: string;
  cabinClass: CabinClass;
  row: number;
  column: string;
  position: SeatPosition;
  product: SeatProduct;
  accessible?: boolean;
  blocked?: boolean;
};

type FlightSearchBase = {
  originIata: string;
  destinationIata: string;
  departDate: string;
  cabinClass: CabinClass;
  maxBudgetMinor?: number;
  preferredTime?: "morning" | "afternoon" | "evening";
};

export type FlightSearchInput = FlightSearchBase &
  (
    | { tripType: "one-way"; returnDate?: never }
    | { tripType: "round-trip"; returnDate: string }
  );

export type FlexibleDateOption = {
  date: string;
  label: string;
  flightCount: number;
  fromFareMinor: number | null;
  selected: boolean;
};

export type CabinFareSummary = {
  cabinClass: CabinClass;
  currency: Currency;
  baseFareMinor: number;
  remainingSeats: number;
};

export type FlightOption = {
  id: string;
  revision: string;
  flightNumber: string;
  origin: AirportSummary;
  destination: AirportSummary;
  departureAt: string;
  arrivalAt: string;
  departureLocalDate: string;
  arrivalLocalDate: string;
  departureLocalTime?: string;
  arrivalLocalTime?: string;
  durationMinutes: number;
  operationalStatus: "scheduled" | "delayed";
  aircraftName: string;
  cabinClass: CabinClass;
  currency: Currency;
  baseFareMinor: number;
  remainingSeats: number;
  cabinFares: CabinFareSummary[];
};

export type SearchLegResult = {
  selectedDate: string;
  flexibleDates: FlexibleDateOption[];
  flights: FlightOption[];
  nextAvailable: {
    requestedDate: string;
    date: string;
    flights: FlightOption[];
  } | null;
};

export type FlightSearchResponse = {
  tripType: TripType;
  query: FlightSearchInput;
  outbound: SearchLegResult;
  inbound: SearchLegResult | null;
};

export type SeatView = AircraftSeat & {
  availability: SeatAvailability;
  available: boolean;
  selectable: boolean;
  seatFeeMinor: number;
  ariaLabel: string;
  holdExpiresAt?: string;
};

export type CabinSeatSection = {
  cabinClass: CabinClass;
  name: string;
  description: string;
  accent: string;
  amenities: string[];
  rows: number[];
  startingFareMinor: number;
  remainingSeats: number;
  selected: boolean;
  seats: SeatView[];
};

export type SeatMapResponse = {
  flight: Pick<
    FlightOption,
    | "id"
    | "flightNumber"
    | "origin"
    | "destination"
    | "departureAt"
    | "arrivalAt"
    | "aircraftName"
  >;
  cabinClass: CabinClass;
  cabinOrder: readonly CabinClass[];
  cabins: CabinSeatSection[];
  generatedAt: string;
};

export type FlightSeatSelection = { flightId: string; seatCode: string };

export type OneWayItinerarySelection = {
  tripType: "one-way";
  cabinClass: CabinClass;
  outbound: FlightSeatSelection;
};

export type RoundTripItinerarySelection = {
  tripType: "round-trip";
  cabinClass: CabinClass;
  outbound: FlightSeatSelection;
  inbound: FlightSeatSelection;
};

export type ItinerarySelection = OneWayItinerarySelection | RoundTripItinerarySelection;

export type HoldItineraryInput = {
  requestId: string;
  selection: ItinerarySelection;
};

/** Compatibility alias for consumers that specifically require two legs. */
export type RoundTripSelection = RoundTripItinerarySelection;
/** Legacy shape accepted only by the round-trip compatibility function. */
export type HoldRoundTripInput =
  | HoldItineraryInput
  | {
      requestId: string;
      selection: Omit<RoundTripItinerarySelection, "tripType">;
    };

export type QuoteBreakdown = {
  tripType: TripType;
  currency: Currency;
  cabinClass: CabinClass;
  /** Canonical per-segment prices; summary fields below remain compatibility totals. */
  segments: ItinerarySegments<QuoteSegmentBreakdown>;
  outboundBaseFareMinor: number;
  inboundBaseFareMinor: number | null;
  baseFareMinor: number;
  outboundSeatFeeMinor: number;
  inboundSeatFeeMinor: number | null;
  seatFeesBeforeDiscountMinor: number;
  proDiscountRate: number;
  proDiscountMinor: number;
  seatFeesMinor: number;
  totalMinor: number;
};

export type QuoteSegmentBreakdown = {
  _key: "outbound" | "inbound";
  direction: "outbound" | "inbound";
  baseFareMinor: number;
  seatFeeBeforeDiscountMinor: number;
  proDiscountMinor: number;
  seatFeeMinor: number;
  totalMinor: number;
};

export type LockedQuote = QuoteBreakdown & {
  _type: "pricingQuote";
  proDiscountRatePercent: number;
  farePolicyRevision: string;
  outboundFlightRevision: string;
  inboundFlightRevision: string | null;
  quotedAt: string;
  lockedUntil: string;
};

export type HoldItineraryResult = {
  bookingId: string;
  tripType: TripType;
  expiresAt: string;
  quote: LockedQuote;
  checkoutUrl: string;
};

/** Compatibility alias for the original endpoint name. */
export type HoldRoundTripResult = HoldItineraryResult;

export type ConfirmDemoBookingInput = {
  bookingId: string;
  passenger: { fullName: string };
  paymentScenario: "success" | "decline";
};

export type TripSegment = {
  direction: "outbound" | "inbound";
  flightId: string;
  flightNumber: string;
  flightRevision: string;
  origin: AirportSummary;
  destination: AirportSummary;
  departureAt: string;
  arrivalAt: string;
  departureLocalDate: string;
  arrivalLocalDate: string;
  departureLocalTime?: string;
  arrivalLocalTime?: string;
  cabinClass: CabinClass;
  seatCode: string;
  seatPosition: SeatPosition;
  seatProduct: SeatProduct;
};

export type CheckoutSummary = {
  bookingId: string;
  tripType: TripType;
  status: "held" | "confirmed";
  cabinClass: CabinClass;
  expiresAt: string;
  remainingSeconds: number;
  segments: ItinerarySegments<TripSegment>;
  quote: LockedQuote;
};

export type TripSummary = {
  bookingId: string;
  tripType: TripType;
  ticketId: string;
  ticketNumber: string;
  status: "confirmed";
  bookedAt: string;
  passengerFullName: string;
  cabinClass: CabinClass;
  segments: ItinerarySegments<TripSegment>;
  quote: LockedQuote;
};

export type ConfirmDemoBookingResult =
  | {
      status: "confirmed";
      bookingId: string;
      ticket: TripSummary;
    }
  | {
      status: "declined";
      bookingId: string;
      seatsHeldUntil: string;
      message: string;
    };

export type TripsResponse = { trips: TripSummary[] };

export type ItinerarySegments<T> = [T] | [T, T];

export type UpcomingFlightsInput = {
  originIata?: string;
  destinationIata?: string;
  cabinClass: CabinClass;
  cursor?: string;
  limit: number;
};

export type UpcomingFlightsResponse = {
  flights: FlightOption[];
  pageInfo: {
    nextCursor: string | null;
    hasNextPage: boolean;
  };
};

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "SEAT_UNAVAILABLE"
  | "HOLD_EXPIRED"
  | "CONFLICT"
  | "CONFIGURATION_REQUIRED"
  | "INTERNAL_ERROR";

export type ApiErrorBody = {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  };
};

export type CabinComparisonResult = {
  outboundFlightId: string;
  inboundFlightId: string;
  currency: Currency;
  cabins: Array<{
    cabinClass: CabinClass;
    outboundBaseFareMinor: number | null;
    inboundBaseFareMinor: number | null;
    totalBaseFareMinor: number | null;
    available: boolean;
  }>;
};

export type LiveSeatOptionsInput = {
  flightId: string;
  cabinClass: CabinClass;
  preference?: SeatPosition;
  maximumSeatFeeMinor?: number;
};

export type LiveSeatOptionsResponse = {
  flightId: string;
  /** Flight context used to distinguish outbound and return seat recommendations. */
  flight: SeatMapResponse["flight"];
  cabinClass: CabinClass;
  preference?: SeatPosition;
  /** Every currently available seat in the selected cabin before preference filters. */
  totalAvailable: number;
  /** Available seats satisfying the requested position and maximum fee. */
  matchingAvailable: number;
  /** Matching seats intentionally omitted from the concise concierge response. */
  moreAvailable: number;
  /** The best live matches for chat. Intentionally capped at three. */
  recommendations: SeatView[];
};

export type ConciergeRequest = {
  id?: string;
  messages: unknown[];
};
