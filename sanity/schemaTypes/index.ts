import { aircraftTemplate } from "./documents/aircraftTemplate";
import { airport } from "./documents/airport";
import { booking } from "./documents/booking";
import { cabinProduct } from "./documents/cabinProduct";
import { farePolicy } from "./documents/farePolicy";
import { flight } from "./documents/flight";
import { membershipBenefit } from "./documents/membershipBenefit";
import { seatState } from "./documents/seatState";
import { ticket } from "./documents/ticket";
import { travelPolicy } from "./documents/travelPolicy";
import { aircraftCabinSection } from "./objects/aircraftCabinSection";
import { aircraftSeat } from "./objects/aircraftSeat";
import { bookingLegSnapshot } from "./objects/bookingLegSnapshot";
import { flightCabinFare } from "./objects/flightCabinFare";
import { flightCabinSnapshot } from "./objects/flightCabinSnapshot";
import { passenger } from "./objects/passenger";
import { policyFaq } from "./objects/policyFaq";
import { pricingQuote } from "./objects/pricingQuote";
import { seatFeeRule } from "./objects/seatFeeRule";
import { ticketSegmentSnapshot } from "./objects/ticketSegmentSnapshot";

export const schemaTypes = [
  aircraftSeat,
  aircraftCabinSection,
  flightCabinSnapshot,
  flightCabinFare,
  seatFeeRule,
  bookingLegSnapshot,
  pricingQuote,
  passenger,
  policyFaq,
  ticketSegmentSnapshot,
  airport,
  cabinProduct,
  aircraftTemplate,
  farePolicy,
  flight,
  travelPolicy,
  membershipBenefit,
  seatState,
  booking,
  ticket,
];
