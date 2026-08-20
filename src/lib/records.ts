import type {
  AircraftSeat,
  AirportSummary,
  CabinClass,
  CabinFareSummary,
  Currency,
  ItinerarySegments,
  LockedQuote,
  SeatFeeRule,
  SeatAvailability,
  SeatPosition,
  SeatProduct,
  TripType,
} from "@/lib/types";

export type FlightRecord = {
  _id: string;
  _rev: string;
  _type: "flight";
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
  salesStatus: "open" | "closed";
  operationalStatus: "scheduled" | "delayed" | "cancelled" | "departed";
  aircraftName: string;
  aircraftRevision?: string;
  inventoryRevision: string;
  farePolicyId: string;
  cabinFares: CabinFareSummary[];
  seatLayoutSnapshot: AircraftSeat[];
};

export type SeatStateRecord = {
  _id: string;
  _rev: string;
  _type: "seatState";
  flightId: string;
  flight?: { _type: "reference"; _ref: string };
  seatCode: string;
  cabinClass: CabinClass;
  row: number;
  column: string;
  position: SeatPosition;
  product: SeatProduct;
  accessible?: boolean;
  blocked?: boolean;
  status: SeatAvailability;
  seatFeeMinor: number;
  heldByBookingId?: string;
  holdOwnerKey?: string;
  holdExpiresAt?: string;
  bookingId?: string;
  inventoryRevision: string;
  updatedAt: string;
};

export type BookingLegRecord = {
  _type: "bookingLegSnapshot";
  direction: "outbound" | "inbound";
  flight: { _type: "reference"; _ref: string };
  flightId: string;
  flightRevision: string;
  flightNumber: string;
  originIata: string;
  destinationIata: string;
  departureAt: string;
  arrivalAt: string;
  departureLocalDate: string;
  arrivalLocalDate: string;
  departureLocalTime?: string;
  arrivalLocalTime?: string;
  cabinClass: CabinClass;
  seatStateId: string;
  seatCode: string;
  seatPosition: SeatPosition;
  seatProduct: SeatProduct;
  baseFareMinor: number;
  seatFeeMinor: number;
};

export type TicketSegmentRecord = {
  _key: "outbound" | "inbound";
  _type: "ticketSegmentSnapshot";
  direction: "outbound" | "inbound";
  flightId: string;
  flightRevision: string;
  flightNumber: string;
  originIata: string;
  destinationIata: string;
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

export type BookingRecord = {
  _id: string;
  _rev: string;
  _type: "booking";
  bookingReference?: string;
  ownerClerkUserId: string;
  ownerKey: string;
  requestId: string;
  status: "held" | "confirmed" | "expired";
  tripType: TripType;
  cabinClass: CabinClass;
  outbound: BookingLegRecord;
  inbound?: BookingLegRecord;
  quote: LockedQuote;
  farePolicyRevision: string;
  proAtQuote: boolean;
  holdExpiresAt: string;
  createdAt: string;
  confirmedAt?: string;
  paymentState: "pending" | "declined" | "succeeded";
  passenger?: { _type: "passenger"; fullName: string };
  ticket?: { _type: "reference"; _ref: string };
};

export type TicketRecord = {
  _id: string;
  _rev: string;
  _type: "ticket";
  ownerClerkUserId: string;
  booking: { _type: "reference"; _ref: string };
  bookingId: string;
  ticketNumber: string;
  issuedAt: string;
  passengerFullName: string;
  tripType: TripType;
  cabinClass: CabinClass;
  segments: ItinerarySegments<TicketSegmentRecord>;
  quote: LockedQuote;
};

export type FarePolicyRecord = {
  _id: string;
  _rev: string;
  _type: "farePolicy";
  currency: Currency;
  proSeatDiscountRate: number;
  revision: string;
  proSeatDiscountPercent?: number;
  seatFeeRules: SeatFeeRule[];
};
