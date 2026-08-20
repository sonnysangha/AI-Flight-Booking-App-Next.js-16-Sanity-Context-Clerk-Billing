import { getCliClient } from "sanity/cli";
import { formatInTimeZone } from "date-fns-tz";
import {
  DEMO_LAYOUT_REVISION,
  seatStateDocumentId,
  type AircraftSeat,
  type CabinClass,
} from "./aircraftLayout";
import {
  CONTEXT_FILTER,
  CONTEXT_INSTRUCTIONS,
  CONTEXT_SLUG,
} from "./contextConfig";
import {
  DEMO_BASELINE_DOCUMENT_COUNTS,
  DEMO_FLIGHT_COUNT,
  DEMO_ROUTES,
  DEMO_SEED_DAY_COUNT,
  DEMO_TRACKED_DOCUMENT_COUNT,
} from "./demoFlightSchedule";
import { demoSeedDates } from "./demoSeedWindow";

type Counts = {
  airport: number;
  aircraftTemplate: number;
  cabinProduct: number;
  farePolicy: number;
  travelPolicy: number;
  membershipBenefit: number;
  flight: number;
  seatState: number;
  booking: number;
  ticket: number;
  agentContext: number;
  insightConversation: number;
  userDocuments: number;
};

type TripType = "one-way" | "round-trip";

type SeatStateCheck = {
  _id: string;
  flightId: string | null;
  flight: {
    _id: string;
    inventoryRevision: string | null;
    seatLayoutSnapshot: AircraftSeat[];
  } | null;
  seatCode: string | null;
  cabinClass: CabinClass | null;
  row: number | null;
  column: string | null;
  position: AircraftSeat["position"] | null;
  product: AircraftSeat["product"] | null;
  accessible: boolean | null;
  blocked: boolean | null;
  status: string | null;
  seatFeeMinor: number | null;
  holdExpiresAt: string | null;
  heldByBookingId: string | null;
  holdOwnerKey: string | null;
  bookingId: string | null;
  inventoryRevision: string | null;
  updatedAt: string | null;
};

type BookingLegCheck = {
  direction: "outbound" | "inbound" | null;
  flightId: string | null;
  flightRef: string | null;
  flightRevision: string | null;
  flightNumber: string | null;
  originIata: string | null;
  destinationIata: string | null;
  departureAt: string | null;
  arrivalAt: string | null;
  cabinClass: CabinClass | null;
  seatStateId: string | null;
  seatCode: string | null;
  seatPosition: AircraftSeat["position"] | null;
  seatProduct: AircraftSeat["product"] | null;
  baseFareMinor: number | null;
  seatFeeMinor: number | null;
};

type QuoteCheck = {
  tripType: TripType | null;
  currency: string | null;
  cabinClass: CabinClass | null;
  segmentDirections: Array<"outbound" | "inbound"> | null;
  outboundBaseFareMinor: number | null;
  inboundBaseFareMinor: number | null;
  baseFareMinor: number | null;
  seatFeesBeforeDiscountMinor: number | null;
  seatFeesMinor: number | null;
  proDiscountRate: number | null;
  proDiscountMinor: number | null;
  totalMinor: number | null;
  farePolicyRevision: string | null;
  quotedAt: string | null;
  lockedUntil: string | null;
};

type BookingCheck = {
  _id: string;
  ownerClerkUserId: string | null;
  ownerKey: string | null;
  requestId: string | null;
  status: string | null;
  tripType: TripType | null;
  cabinClass: CabinClass | null;
  outbound: BookingLegCheck | null;
  inbound: BookingLegCheck | null;
  quote: QuoteCheck | null;
  farePolicyRevision: string | null;
  proAtQuote: boolean | null;
  holdExpiresAt: string | null;
  paymentState: string | null;
  passengerFullName: string | null;
  ticketRef: string | null;
  createdAt: string | null;
  confirmedAt: string | null;
};

type TicketSegmentCheck = {
  direction: "outbound" | "inbound" | null;
  flightId: string | null;
  flightRevision: string | null;
  flightNumber: string | null;
  originIata: string | null;
  destinationIata: string | null;
  departureAt: string | null;
  arrivalAt: string | null;
  cabinClass: CabinClass | null;
  seatCode: string | null;
  seatPosition: AircraftSeat["position"] | null;
  seatProduct: AircraftSeat["product"] | null;
};

type TicketCheck = {
  _id: string;
  ticketNumber: string | null;
  bookingId: string | null;
  bookingRef: string | null;
  ownerClerkUserId: string | null;
  passengerFullName: string | null;
  tripType: TripType | null;
  cabinClass: CabinClass | null;
  segments: TicketSegmentCheck[] | null;
  quote: QuoteCheck | null;
  issuedAt: string | null;
};

type FlightInventoryCheck = {
  _id: string;
  flightNumber: string;
  originIata: string | null;
  destinationIata: string | null;
  departureAt: string | null;
  departureLocalDate: string | null;
  departureLocalTime: string | null;
  arrivalAt: string | null;
  arrivalLocalTime: string | null;
  durationMinutes: number | null;
  inventoryRevision: string | null;
  cabinFareCount: number;
  firstFareMinor: number | null;
  businessFareMinor: number | null;
  economyFareMinor: number | null;
  snapshotSeats: number;
  snapshotExpectedFirstCodes: number;
  snapshotStaleFirstCodes: number;
  sparseSeatClaims: number;
  unblockedFirst: number;
  unblockedBusiness: number;
  unblockedEconomy: number;
  remainingFirst: number | null;
  remainingBusiness: number | null;
  remainingEconomy: number | null;
};

type ContextDocument = {
  _id: string;
  slug: string | null;
  groqFilter: string | null;
  instructions: string | null;
};

type CustomerHelpContentCheck = {
  _id: string;
  active: boolean | null;
  commonQuestions: Array<{
    _key: string | null;
    _type: string | null;
    questionKey: string | null;
    question: string | null;
    answer: string | null;
    searchTerms: string[] | null;
  }> | null;
};

// These are verifier guardrails, not a reflection of a Sanity plan limit. They
// keep the demo decisively sparse and catch a dense per-flight inventory
// regression long before it can threaten the project's document allowance.
const MAX_SPARSE_SEAT_CLAIMS = DEMO_FLIGHT_COUNT * 4;
const MAX_DYNAMIC_DOCUMENTS = DEMO_FLIGHT_COUNT * 8;
const MAX_INSIGHT_CONVERSATIONS = DEMO_FLIGHT_COUNT;

const BOOKING_LEG_CHECK_PROJECTION = /* groq */ `{
  direction,
  flightId,
  "flightRef": flight._ref,
  flightRevision,
  flightNumber,
  originIata,
  destinationIata,
  departureAt,
  arrivalAt,
  cabinClass,
  seatStateId,
  seatCode,
  seatPosition,
  seatProduct,
  baseFareMinor,
  seatFeeMinor
}`;

const QUOTE_CHECK_PROJECTION = /* groq */ `{
  tripType,
  currency,
  cabinClass,
  "segmentDirections": segments[].direction,
  outboundBaseFareMinor,
  inboundBaseFareMinor,
  baseFareMinor,
  seatFeesBeforeDiscountMinor,
  seatFeesMinor,
  proDiscountRate,
  proDiscountMinor,
  totalMinor,
  farePolicyRevision,
  quotedAt,
  lockedUntil
}`;

const client = getCliClient({ apiVersion: "2026-08-01" });
const { dataset, projectId, token } = client.config();

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertNonEmptyString(
  value: string | null,
  message: string,
): asserts value is string {
  assert(typeof value === "string" && value.length > 0, message);
}

function assertIsoDate(
  value: string | null,
  message: string,
): asserts value is string {
  assertNonEmptyString(value, message);
  assert(Number.isFinite(Date.parse(value)), message);
}

function assertMinorUnits(
  value: number | null,
  message: string,
): asserts value is number {
  assert(Number.isInteger(value) && (value ?? -1) >= 0, message);
}

function inferredBookingTripType(booking: BookingCheck): TripType {
  if (booking.tripType) return booking.tripType;
  return booking.inbound ? "round-trip" : "one-way";
}

function inferredTicketTripType(ticket: TicketCheck): TripType {
  if (ticket.tripType) return ticket.tripType;
  return ticket.segments?.length === 2 ? "round-trip" : "one-way";
}

function bookingLegs(booking: BookingCheck): BookingLegCheck[] {
  const tripType = inferredBookingTripType(booking);
  assert(booking.outbound, `${booking._id} is missing its outbound leg.`);
  if (tripType === "one-way") {
    assert(
      !booking.inbound,
      `${booking._id} is one-way but contains an inbound leg.`,
    );
    return [booking.outbound];
  }
  assert(
    booking.inbound,
    `${booking._id} is round-trip but is missing its inbound leg.`,
  );
  return [booking.outbound, booking.inbound];
}

function sameSnapshotSegment(
  ticketSegment: TicketSegmentCheck,
  bookingLeg: BookingLegCheck,
) {
  return (
    ticketSegment.direction === bookingLeg.direction &&
    ticketSegment.flightId === bookingLeg.flightId &&
    ticketSegment.flightRevision === bookingLeg.flightRevision &&
    ticketSegment.flightNumber === bookingLeg.flightNumber &&
    ticketSegment.originIata === bookingLeg.originIata &&
    ticketSegment.destinationIata === bookingLeg.destinationIata &&
    ticketSegment.departureAt === bookingLeg.departureAt &&
    ticketSegment.arrivalAt === bookingLeg.arrivalAt &&
    ticketSegment.cabinClass === bookingLeg.cabinClass &&
    ticketSegment.seatCode === bookingLeg.seatCode &&
    ticketSegment.seatPosition === bookingLeg.seatPosition &&
    ticketSegment.seatProduct === bookingLeg.seatProduct
  );
}

function validateQuote(
  booking: BookingCheck,
  legs: BookingLegCheck[],
  tripType: TripType,
) {
  const quote = booking.quote;
  assert(quote, `${booking._id} is missing its locked quote.`);
  assert(
    quote.currency === "USD",
    `${booking._id} quote currency must be USD.`,
  );
  assert(
    quote.cabinClass === booking.cabinClass,
    `${booking._id} quote cabin does not match the booking cabin.`,
  );
  if (quote.tripType) {
    assert(
      quote.tripType === tripType,
      `${booking._id} quote trip type does not match the itinerary.`,
    );
  }
  if (quote.segmentDirections) {
    const expectedDirections =
      tripType === "round-trip" ? ["outbound", "inbound"] : ["outbound"];
    assert(
      JSON.stringify(quote.segmentDirections) ===
        JSON.stringify(expectedDirections),
      `${booking._id} quote segment order does not match the itinerary.`,
    );
  }

  const baseFares = legs.map((leg) => {
    assertMinorUnits(
      leg.baseFareMinor,
      `${booking._id} has an invalid leg base fare.`,
    );
    return leg.baseFareMinor;
  });
  const seatFees = legs.map((leg) => {
    assertMinorUnits(
      leg.seatFeeMinor,
      `${booking._id} has an invalid leg seat fee.`,
    );
    return leg.seatFeeMinor;
  });
  const expectedBaseFare = baseFares.reduce((total, value) => total + value, 0);
  const expectedSeatFees = seatFees.reduce((total, value) => total + value, 0);
  assert(
    quote.outboundBaseFareMinor === baseFares[0] &&
      (tripType === "one-way" || quote.inboundBaseFareMinor === baseFares[1]),
    `${booking._id} quote does not preserve its leg base fares.`,
  );
  assert(
    quote.baseFareMinor === expectedBaseFare,
    `${booking._id} quote base-fare total is inconsistent.`,
  );
  assert(
    quote.seatFeesBeforeDiscountMinor === expectedSeatFees,
    `${booking._id} quote seat-fee total is inconsistent.`,
  );
  assertMinorUnits(
    quote.proDiscountMinor,
    `${booking._id} has an invalid Pro discount.`,
  );
  assertMinorUnits(
    quote.seatFeesMinor,
    `${booking._id} has invalid net seat fees.`,
  );
  assertMinorUnits(
    quote.totalMinor,
    `${booking._id} has an invalid quote total.`,
  );
  assert(
    typeof quote.proDiscountRate === "number" &&
      quote.proDiscountRate >= 0 &&
      quote.proDiscountRate <= 1,
    `${booking._id} has an invalid Pro discount rate.`,
  );
  assert(
    quote.seatFeesMinor === expectedSeatFees - quote.proDiscountMinor,
    `${booking._id} net seat fees do not match its discount.`,
  );
  assert(
    quote.totalMinor === expectedBaseFare + quote.seatFeesMinor,
    `${booking._id} quote total does not match fare plus seat fees.`,
  );
  assert(
    booking.proAtQuote === quote.proDiscountRate > 0,
    `${booking._id} Pro entitlement snapshot does not match its discount rate.`,
  );
  assert(
    booking.farePolicyRevision === quote.farePolicyRevision,
    `${booking._id} fare-policy revisions do not match.`,
  );
  assertIsoDate(quote.quotedAt, `${booking._id} quote is missing quotedAt.`);
  assertIsoDate(
    quote.lockedUntil,
    `${booking._id} quote is missing lockedUntil.`,
  );
  assert(
    quote.lockedUntil === booking.holdExpiresAt,
    `${booking._id} quote lock does not match its hold expiry.`,
  );
}

function validateBookingLeg(
  booking: BookingCheck,
  leg: BookingLegCheck,
  direction: "outbound" | "inbound",
  seatStatesById: ReadonlyMap<string, SeatStateCheck>,
) {
  assert(
    leg.direction === direction,
    `${booking._id} has an invalid ${direction} direction.`,
  );
  assertNonEmptyString(
    leg.flightId,
    `${booking._id} ${direction} is missing flightId.`,
  );
  assert(
    leg.flightRef === leg.flightId,
    `${booking._id} ${direction} flight reference does not match flightId.`,
  );
  assertNonEmptyString(
    leg.flightRevision,
    `${booking._id} ${direction} is missing its flight revision.`,
  );
  assertNonEmptyString(
    leg.flightNumber,
    `${booking._id} ${direction} is missing its flight number.`,
  );
  assertNonEmptyString(
    leg.originIata,
    `${booking._id} ${direction} is missing its origin IATA code.`,
  );
  assertNonEmptyString(
    leg.destinationIata,
    `${booking._id} ${direction} is missing its destination IATA code.`,
  );
  assertIsoDate(
    leg.departureAt,
    `${booking._id} ${direction} departure is invalid.`,
  );
  assertIsoDate(
    leg.arrivalAt,
    `${booking._id} ${direction} arrival is invalid.`,
  );
  assert(
    Date.parse(leg.arrivalAt) > Date.parse(leg.departureAt),
    `${booking._id} ${direction} must arrive after departure.`,
  );
  assert(
    leg.cabinClass === booking.cabinClass,
    `${booking._id} ${direction} cabin does not match the booking.`,
  );
  assertNonEmptyString(
    leg.seatCode,
    `${booking._id} ${direction} is missing its seat code.`,
  );
  assertNonEmptyString(
    leg.seatStateId,
    `${booking._id} ${direction} is missing its seat-state ID.`,
  );
  assert(
    leg.seatStateId === seatStateDocumentId(leg.flightId, leg.seatCode),
    `${booking._id} ${direction} does not use the deterministic seat-state ID.`,
  );
  const seatState = seatStatesById.get(leg.seatStateId);
  assert(seatState, `${booking._id} ${direction} seat claim is missing.`);
  assert(
    seatState.flightId === leg.flightId &&
      seatState.seatCode === leg.seatCode &&
      seatState.cabinClass === leg.cabinClass &&
      seatState.position === leg.seatPosition &&
      seatState.product === leg.seatProduct,
    `${booking._id} ${direction} snapshot differs from its sparse seat claim.`,
  );
}

function quotesMatch(left: QuoteCheck | null, right: QuoteCheck | null) {
  if (!left || !right) return false;
  return (
    left.currency === right.currency &&
    left.cabinClass === right.cabinClass &&
    left.outboundBaseFareMinor === right.outboundBaseFareMinor &&
    left.inboundBaseFareMinor === right.inboundBaseFareMinor &&
    left.baseFareMinor === right.baseFareMinor &&
    left.seatFeesBeforeDiscountMinor === right.seatFeesBeforeDiscountMinor &&
    left.seatFeesMinor === right.seatFeesMinor &&
    left.proDiscountRate === right.proDiscountRate &&
    left.proDiscountMinor === right.proDiscountMinor &&
    left.totalMinor === right.totalMinor &&
    left.farePolicyRevision === right.farePolicyRevision &&
    left.quotedAt === right.quotedAt &&
    left.lockedUntil === right.lockedUntil
  );
}

async function main() {
  assert(dataset && projectId, "Sanity project and dataset are required.");

  const counts = await client.fetch<Counts>(`{
    "airport": count(*[_type == "airport"]),
    "aircraftTemplate": count(*[_type == "aircraftTemplate"]),
    "cabinProduct": count(*[_type == "cabinProduct"]),
    "farePolicy": count(*[_type == "farePolicy"]),
    "travelPolicy": count(*[_type == "travelPolicy"]),
    "membershipBenefit": count(*[_type == "membershipBenefit"]),
    "flight": count(*[_type == "flight"]),
    "seatState": count(*[_type == "seatState"]),
    "booking": count(*[_type == "booking"]),
    "ticket": count(*[_type == "ticket"]),
    "agentContext": count(*[_type == "sanity.agentContext"]),
    "insightConversation": count(*[_type == "sanity.agentContextConversation"]),
    "userDocuments": count(*[!(_type match "system.*")])
  }`);

  assert(
    counts.airport === DEMO_BASELINE_DOCUMENT_COUNTS.airport,
    `Expected ${DEMO_BASELINE_DOCUMENT_COUNTS.airport} airports, found ${counts.airport}.`,
  );
  assert(
    counts.aircraftTemplate === 1,
    `Expected 1 aircraft template, found ${counts.aircraftTemplate}.`,
  );
  assert(
    counts.cabinProduct === 3,
    `Expected 3 cabin products, found ${counts.cabinProduct}.`,
  );
  assert(
    counts.farePolicy === 1,
    `Expected 1 fare policy, found ${counts.farePolicy}.`,
  );
  assert(
    counts.travelPolicy === 2,
    `Expected 2 travel policies, found ${counts.travelPolicy}.`,
  );
  assert(
    counts.membershipBenefit === 2,
    `Expected 2 membership benefits, found ${counts.membershipBenefit}.`,
  );
  assert(
    counts.flight === DEMO_BASELINE_DOCUMENT_COUNTS.flight,
    `Expected ${DEMO_BASELINE_DOCUMENT_COUNTS.flight} flights, found ${counts.flight}.`,
  );
  assert(
    counts.agentContext === 1,
    `Expected 1 Context document, found ${counts.agentContext}.`,
  );
  const trackedDocuments = Object.entries(counts).reduce(
    (total, [key, count]) => (key === "userDocuments" ? total : total + count),
    0,
  );
  const dynamicDocuments =
    counts.seatState +
    counts.booking +
    counts.ticket +
    counts.insightConversation;
  const baselineDocuments = trackedDocuments - dynamicDocuments;
  assert(
    baselineDocuments === DEMO_TRACKED_DOCUMENT_COUNT,
    `Expected ${DEMO_TRACKED_DOCUMENT_COUNT} fixed demo documents, found ${baselineDocuments}.`,
  );
  assert(
    counts.userDocuments === trackedDocuments,
    `Found ${counts.userDocuments - trackedDocuments} untracked user documents; refusing to ignore possible quota growth.`,
  );
  assert(
    counts.seatState <= MAX_SPARSE_SEAT_CLAIMS,
    `Sparse seat claims exceeded the ${MAX_SPARSE_SEAT_CLAIMS}-document demo guardrail.`,
  );
  assert(
    counts.insightConversation <= MAX_INSIGHT_CONVERSATIONS,
    `Insight conversations exceeded the ${MAX_INSIGHT_CONVERSATIONS}-document demo guardrail.`,
  );
  assert(
    dynamicDocuments <= MAX_DYNAMIC_DOCUMENTS,
    `Dynamic documents exceeded the ${MAX_DYNAMIC_DOCUMENTS}-document demo guardrail.`,
  );
  const dynamicDocumentBudgetRemaining =
    MAX_DYNAMIC_DOCUMENTS - dynamicDocuments;

  const customerHelpContent = await client.fetch<CustomerHelpContentCheck[]>(
    `*[_id in $documentIds && !(_id in path("drafts.**"))]{
      _id,
      active,
      commonQuestions[]{_key, _type, questionKey, question, answer, searchTerms}
    } | order(_id asc)`,
    {
      documentIds: [
        "travel-policy.demo-booking",
        "travel-policy.dummy-payment",
        "membership-benefit.ai-concierge",
        "membership-benefit.seat-discount",
      ],
    },
  );
  assert(
    customerHelpContent.length === 4,
    `Expected 4 published customer-help documents, found ${customerHelpContent.length}.`,
  );
  for (const document of customerHelpContent) {
    assert(document.active === true, `${document._id} is not active.`);
    assert(
      document.commonQuestions && document.commonQuestions.length > 0,
      `${document._id} has no common customer questions.`,
    );
    const questionKeys = new Set<string>();
    for (const question of document.commonQuestions) {
      assertNonEmptyString(
        question._key,
        `${document._id} contains a question without an array key.`,
      );
      assert(
        question._type === "policyFaq",
        `${document._id}.${question._key} is not a policyFaq object.`,
      );
      assertNonEmptyString(
        question.questionKey,
        `${document._id}.${question._key} is missing its question key.`,
      );
      assert(
        !questionKeys.has(question.questionKey),
        `${document._id} repeats question key ${question.questionKey}.`,
      );
      questionKeys.add(question.questionKey);
      assertNonEmptyString(
        question.question,
        `${document._id}.${question.questionKey} is missing its question.`,
      );
      assertNonEmptyString(
        question.answer,
        `${document._id}.${question.questionKey} is missing its answer.`,
      );
    }
  }

  const contextVisibleCustomerHelpCount = await client.fetch<number>(
    `count(*[(${CONTEXT_FILTER}) && defined(commonQuestions) && count(commonQuestions) > 0])`,
  );
  assert(
    contextVisibleCustomerHelpCount === 4,
    `Expected Context to expose 4 active customer-help documents, found ${contextVisibleCustomerHelpCount}.`,
  );

  const expectedFirstCodes = ["1A", "1D", "1G", "1K", "2A", "2D", "2G", "2K"];
  const staleFirstCodes = ["1C", "1F", "2C", "2F"];
  const flights = await client.fetch<FlightInventoryCheck[]>(
    `*[_type == "flight"] | order(_id asc) {
      _id,
      flightNumber,
      "originIata": origin->iataCode,
      "destinationIata": destination->iataCode,
      departureAt,
      departureLocalDate,
      departureLocalTime,
      arrivalAt,
      arrivalLocalTime,
      durationMinutes,
      inventoryRevision,
      "cabinFareCount": count(cabinFares),
      "firstFareMinor": cabinFares[cabinClass == "first"][0].baseFareMinor,
      "businessFareMinor": cabinFares[cabinClass == "business"][0].baseFareMinor,
      "economyFareMinor": cabinFares[cabinClass == "economy"][0].baseFareMinor,
      "snapshotSeats": count(seatLayoutSnapshot),
      "snapshotExpectedFirstCodes": count(seatLayoutSnapshot[cabinClass == "first" && seatCode in $expectedFirstCodes]),
      "snapshotStaleFirstCodes": count(seatLayoutSnapshot[cabinClass == "first" && seatCode in $staleFirstCodes]),
      "sparseSeatClaims": count(*[_type == "seatState" && flightId == ^._id]),
      "unblockedFirst": count(seatLayoutSnapshot[cabinClass == "first" && blocked != true]),
      "unblockedBusiness": count(seatLayoutSnapshot[cabinClass == "business" && blocked != true]),
      "unblockedEconomy": count(seatLayoutSnapshot[cabinClass == "economy" && blocked != true]),
      "remainingFirst": cabinFares[cabinClass == "first"][0].remainingSeats,
      "remainingBusiness": cabinFares[cabinClass == "business"][0].remainingSeats,
      "remainingEconomy": cabinFares[cabinClass == "economy"][0].remainingSeats
    }`,
    {
      expectedFirstCodes,
      staleFirstCodes,
    },
  );

  assert(
    flights.length === DEMO_FLIGHT_COUNT,
    `Expected ${DEMO_FLIGHT_COUNT} projected flight inventories, found ${flights.length}.`,
  );
  const expectedDates = new Set(demoSeedDates());
  const routeCounts = new Map<string, number>();
  const routesByIata = new Map<string, (typeof DEMO_ROUTES)[number]>(
    DEMO_ROUTES.map(
      (route) =>
        [`${route.originIata}-${route.destinationIata}`, route] as const,
    ),
  );

  for (const flight of flights) {
    assert(
      flight.inventoryRevision === DEMO_LAYOUT_REVISION,
      `${flight._id} uses inventory revision ${flight.inventoryRevision ?? "missing"}.`,
    );
    const routeKey = `${flight.originIata ?? "missing"}-${flight.destinationIata ?? "missing"}`;
    const route = routesByIata.get(routeKey);
    assert(route, `${flight._id} exposes unexpected route ${routeKey}.`);
    routeCounts.set(routeKey, (routeCounts.get(routeKey) ?? 0) + 1);
    assert(
      flight.flightNumber === route.flightNumber,
      `${flight._id} uses flight number ${flight.flightNumber}, expected ${route.flightNumber}.`,
    );
    assert(
      flight.durationMinutes === route.durationMinutes,
      `${flight._id} has duration ${flight.durationMinutes ?? "missing"}, expected ${route.durationMinutes}.`,
    );
    assert(
      flight.departureLocalDate && expectedDates.has(flight.departureLocalDate),
      `${flight._id} falls outside the fixed 30-day fixture window.`,
    );
    assert(flight.departureAt, `${flight._id} is missing departureAt.`);
    assert(
      formatInTimeZone(
        new Date(flight.departureAt),
        route.originTimezone,
        "HH:mm",
      ) === route.departureLocalTime &&
        flight.departureLocalTime === route.departureLocalTime,
      `${flight._id} does not depart at ${route.departureLocalTime} origin-local time.`,
    );
    assert(flight.arrivalAt, `${flight._id} is missing arrivalAt.`);
    assert(
      flight.arrivalLocalTime ===
        formatInTimeZone(
          new Date(flight.arrivalAt),
          route.destinationTimezone,
          "HH:mm",
        ),
      `${flight._id} arrivalLocalTime does not match its destination-local arrival time.`,
    );
    assert(
      flight.cabinFareCount === 3 &&
        typeof flight.firstFareMinor === "number" &&
        typeof flight.businessFareMinor === "number" &&
        typeof flight.economyFareMinor === "number",
      `${flight._id} does not expose one explicit fare for every cabin.`,
    );
    assert(
      flight.firstFareMinor > flight.businessFareMinor &&
        flight.businessFareMinor > flight.economyFareMinor,
      `${flight._id} cabin fares are not ordered First, Business, Economy by price.`,
    );
    assert(
      flight.snapshotSeats === 136,
      `${flight._id} has ${flight.snapshotSeats} snapshot seats.`,
    );
    assert(
      flight.snapshotExpectedFirstCodes === 8 &&
        flight.snapshotStaleFirstCodes === 0,
      `${flight._id} does not use the A-D-G-K First Class snapshot.`,
    );
    assert(
      flight.sparseSeatClaims <= flight.snapshotSeats,
      `${flight._id} has more sparse claims than seats in its immutable snapshot.`,
    );
    assert(
      flight.unblockedFirst === 8 && flight.remainingFirst === 8,
      `${flight._id} does not expose the full First Class baseline.`,
    );
    assert(
      flight.unblockedBusiness === 20 && flight.remainingBusiness === 20,
      `${flight._id} does not expose the full Business baseline.`,
    );
    assert(
      flight.unblockedEconomy === 108 && flight.remainingEconomy === 108,
      `${flight._id} does not expose the full Economy baseline.`,
    );
  }

  for (const route of DEMO_ROUTES) {
    const routeKey = `${route.originIata}-${route.destinationIata}`;
    assert(
      routeCounts.get(routeKey) === DEMO_SEED_DAY_COUNT,
      `Expected ${DEMO_SEED_DAY_COUNT} ${routeKey} flights, found ${routeCounts.get(routeKey) ?? 0}.`,
    );
  }

  const operational = await client.fetch<{
    seatStates: SeatStateCheck[];
    bookings: BookingCheck[];
    tickets: TicketCheck[];
  }>(/* groq */ `{
    "seatStates": *[_type == "seatState"] | order(_id asc) {
      _id,
      flightId,
      flight->{
        _id,
        inventoryRevision,
        seatLayoutSnapshot[]{
          _key,
          _type,
          seatCode,
          cabinClass,
          row,
          column,
          position,
          product,
          accessible,
          blocked
        }
      },
      seatCode,
      cabinClass,
      row,
      column,
      position,
      product,
      accessible,
      blocked,
      status,
      seatFeeMinor,
      holdExpiresAt,
      heldByBookingId,
      holdOwnerKey,
      bookingId,
      inventoryRevision,
      updatedAt
    },
    "bookings": *[_type == "booking"] | order(_id asc) {
      _id,
      ownerClerkUserId,
      ownerKey,
      requestId,
      status,
      tripType,
      cabinClass,
      outbound ${BOOKING_LEG_CHECK_PROJECTION},
      inbound ${BOOKING_LEG_CHECK_PROJECTION},
      quote ${QUOTE_CHECK_PROJECTION},
      farePolicyRevision,
      proAtQuote,
      holdExpiresAt,
      paymentState,
      "passengerFullName": passenger.fullName,
      "ticketRef": ticket._ref,
      createdAt,
      confirmedAt
    },
    "tickets": *[_type == "ticket"] | order(_id asc) {
      _id,
      ticketNumber,
      bookingId,
      "bookingRef": booking._ref,
      ownerClerkUserId,
      passengerFullName,
      tripType,
      cabinClass,
      segments[]{
        direction,
        flightId,
        flightRevision,
        flightNumber,
        originIata,
        destinationIata,
        departureAt,
        arrivalAt,
        cabinClass,
        seatCode,
        seatPosition,
        seatProduct
      },
      quote ${QUOTE_CHECK_PROJECTION},
      issuedAt
    }
  }`);

  assert(
    operational.seatStates.length === counts.seatState &&
      operational.bookings.length === counts.booking &&
      operational.tickets.length === counts.ticket,
    "Operational document counts changed during verification; run it again.",
  );

  const now = Date.now();
  const seatStatesById = new Map(
    operational.seatStates.map((state) => [state._id, state] as const),
  );
  const bookingsById = new Map(
    operational.bookings.map((booking) => [booking._id, booking] as const),
  );
  const ticketsById = new Map(
    operational.tickets.map((ticket) => [ticket._id, ticket] as const),
  );
  let legacyTripTypeDocuments = 0;
  let expiredOrphanedSeatClaims = 0;

  for (const state of operational.seatStates) {
    assertNonEmptyString(state.flightId, `${state._id} is missing flightId.`);
    assertNonEmptyString(state.seatCode, `${state._id} is missing seatCode.`);
    assert(
      state._id === seatStateDocumentId(state.flightId, state.seatCode),
      `${state._id} is not the deterministic ID for its flight and seat.`,
    );
    assert(state.flight, `${state._id} references a missing flight.`);
    assert(
      state.flight._id === state.flightId,
      `${state._id} flight reference does not match flightId.`,
    );
    assert(
      state.inventoryRevision === state.flight.inventoryRevision,
      `${state._id} inventory revision differs from its flight snapshot.`,
    );
    const snapshotSeat = state.flight.seatLayoutSnapshot.find(
      (seat) => seat.seatCode === state.seatCode,
    );
    assert(
      snapshotSeat,
      `${state._id} seat does not exist in its flight snapshot.`,
    );
    assert(
      state.cabinClass === snapshotSeat.cabinClass &&
        state.row === snapshotSeat.row &&
        state.column === snapshotSeat.column &&
        state.position === snapshotSeat.position &&
        state.product === snapshotSeat.product &&
        state.accessible === snapshotSeat.accessible &&
        state.blocked === snapshotSeat.blocked,
      `${state._id} metadata differs from its immutable flight snapshot.`,
    );
    assert(
      snapshotSeat.blocked !== true,
      `${state._id} claims a blocked layout seat.`,
    );
    assertMinorUnits(
      state.seatFeeMinor,
      `${state._id} has an invalid seat fee.`,
    );
    assertIsoDate(
      state.updatedAt,
      `${state._id} has an invalid updatedAt value.`,
    );
    assert(
      state.status === "held" || state.status === "booked",
      `${state._id} is not sparse: status ${state.status ?? "missing"} does not represent an operational claim.`,
    );

    if (state.status === "held") {
      assertIsoDate(
        state.holdExpiresAt,
        `${state._id} held claim is missing an expiry.`,
      );
      assertNonEmptyString(
        state.heldByBookingId,
        `${state._id} held claim is missing its booking ID.`,
      );
      assertNonEmptyString(
        state.holdOwnerKey,
        `${state._id} held claim is missing its owner lookup key.`,
      );
      assert(
        !state.bookingId,
        `${state._id} held claim contains a confirmed booking ID.`,
      );
      const booking = bookingsById.get(state.heldByBookingId);
      if (!booking) {
        assert(
          Date.parse(state.holdExpiresAt) <= now,
          `${state._id} is an active orphaned hold.`,
        );
        expiredOrphanedSeatClaims += 1;
      } else {
        assert(
          bookingLegs(booking).some((leg) => leg.seatStateId === state._id),
          `${state._id} is not present in its held booking.`,
        );
        assert(
          state.seatFeeMinor ===
            bookingLegs(booking).find((leg) => leg.seatStateId === state._id)
              ?.seatFeeMinor,
          `${state._id} fee differs from its held booking snapshot.`,
        );
      }
    } else {
      assertNonEmptyString(
        state.bookingId,
        `${state._id} booked claim is missing its booking ID.`,
      );
      assert(
        !state.holdExpiresAt && !state.heldByBookingId && !state.holdOwnerKey,
        `${state._id} booked claim still contains hold metadata.`,
      );
      const booking = bookingsById.get(state.bookingId);
      assert(booking, `${state._id} references a missing confirmed booking.`);
      assert(
        booking.status === "confirmed" &&
          bookingLegs(booking).some((leg) => leg.seatStateId === state._id),
        `${state._id} is not linked to a confirmed booking leg.`,
      );
    }
  }

  for (const booking of operational.bookings) {
    assertNonEmptyString(
      booking.ownerClerkUserId,
      `${booking._id} is missing its owner identity.`,
    );
    assertNonEmptyString(
      booking.ownerKey,
      `${booking._id} is missing its owner key.`,
    );
    assertNonEmptyString(
      booking.requestId,
      `${booking._id} is missing its request ID.`,
    );
    assert(
      booking.status === "held" ||
        booking.status === "confirmed" ||
        booking.status === "expired" ||
        booking.status === "payment_declined",
      `${booking._id} has invalid status ${booking.status ?? "missing"}.`,
    );
    assert(
      booking.cabinClass === "first" ||
        booking.cabinClass === "business" ||
        booking.cabinClass === "economy",
      `${booking._id} has an invalid cabin class.`,
    );
    const tripType = inferredBookingTripType(booking);
    if (!booking.tripType) legacyTripTypeDocuments += 1;
    const legs = bookingLegs(booking);
    legs.forEach((leg, index) =>
      validateBookingLeg(
        booking,
        leg,
        index === 0 ? "outbound" : "inbound",
        seatStatesById,
      ),
    );
    if (tripType === "round-trip") {
      assert(
        Date.parse(legs[1].departureAt ?? "") >
          Date.parse(legs[0].arrivalAt ?? ""),
        `${booking._id} return departs before its outbound arrival.`,
      );
    }
    assertIsoDate(booking.createdAt, `${booking._id} is missing createdAt.`);
    assertIsoDate(
      booking.holdExpiresAt,
      `${booking._id} is missing its hold expiry.`,
    );
    assert(
      Date.parse(booking.holdExpiresAt) > Date.parse(booking.createdAt),
      `${booking._id} hold expiry must follow creation.`,
    );
    validateQuote(booking, legs, tripType);

    const activeHold =
      (booking.status === "held" || booking.status === "payment_declined") &&
      Date.parse(booking.holdExpiresAt) > now;
    if (activeHold) {
      for (const leg of legs) {
        const state = seatStatesById.get(leg.seatStateId ?? "");
        assert(
          state?.status === "held" &&
            state.heldByBookingId === booking._id &&
            state.holdExpiresAt === booking.holdExpiresAt &&
            state.holdOwnerKey === booking.ownerKey,
          `${booking._id} does not own every active seat hold.`,
        );
      }
    }

    if (booking.status === "confirmed") {
      assert(
        booking.paymentState === "succeeded",
        `${booking._id} is confirmed without a successful dummy payment.`,
      );
      assertIsoDate(
        booking.confirmedAt,
        `${booking._id} is missing confirmedAt.`,
      );
      assertNonEmptyString(
        booking.passengerFullName,
        `${booking._id} is missing its passenger snapshot.`,
      );
      assertNonEmptyString(
        booking.ticketRef,
        `${booking._id} is missing its ticket reference.`,
      );
      assert(
        ticketsById.has(booking.ticketRef),
        `${booking._id} ticket is missing.`,
      );
      for (const leg of legs) {
        const state = seatStatesById.get(leg.seatStateId ?? "");
        assert(
          state?.status === "booked" && state.bookingId === booking._id,
          `${booking._id} does not own every confirmed seat claim.`,
        );
      }
    } else {
      assert(
        !booking.ticketRef,
        `${booking._id} is not confirmed but references a ticket.`,
      );
      assert(
        booking.paymentState === "pending" ||
          booking.paymentState === "declined",
        `${booking._id} has an invalid non-confirmed payment state.`,
      );
    }
  }

  for (const ticket of operational.tickets) {
    assertNonEmptyString(
      ticket.ticketNumber,
      `${ticket._id} is missing its ticket number.`,
    );
    assertNonEmptyString(
      ticket.bookingId,
      `${ticket._id} is missing bookingId.`,
    );
    assert(
      ticket.bookingRef === ticket.bookingId,
      `${ticket._id} booking reference does not match bookingId.`,
    );
    const booking = bookingsById.get(ticket.bookingId);
    assert(booking, `${ticket._id} references a missing booking.`);
    assert(
      booking.status === "confirmed" && booking.ticketRef === ticket._id,
      `${ticket._id} is not referenced by its confirmed booking.`,
    );
    assert(
      ticket.ownerClerkUserId === booking.ownerClerkUserId,
      `${ticket._id} owner differs from its booking.`,
    );
    assert(
      ticket.passengerFullName === booking.passengerFullName,
      `${ticket._id} passenger differs from its booking snapshot.`,
    );
    assert(
      ticket.cabinClass === booking.cabinClass,
      `${ticket._id} cabin differs from its booking.`,
    );
    const tripType = inferredTicketTripType(ticket);
    if (!ticket.tripType) legacyTripTypeDocuments += 1;
    assert(
      tripType === inferredBookingTripType(booking),
      `${ticket._id} trip type differs from its booking.`,
    );
    const bookingSnapshotLegs = bookingLegs(booking);
    const ticketSegments = ticket.segments ?? [];
    assert(
      ticketSegments.length === bookingSnapshotLegs.length &&
        ticketSegments.every((segment, index) =>
          sameSnapshotSegment(segment, bookingSnapshotLegs[index]),
        ),
      `${ticket._id} immutable segments differ from its booking.`,
    );
    assert(
      quotesMatch(ticket.quote, booking.quote),
      `${ticket._id} quote differs from its booking.`,
    );
    assertIsoDate(ticket.issuedAt, `${ticket._id} is missing issuedAt.`);
    assert(
      ticket.issuedAt === booking.confirmedAt,
      `${ticket._id} issue time differs from booking confirmation.`,
    );
  }

  const context = await client.fetch<ContextDocument | null>(
    `*[_id == "flight-concierge" && _type == "sanity.agentContext" && !(_id in path("drafts.**"))][0]{
      _id,
      "slug": slug.current,
      groqFilter,
      instructions
    }`,
  );
  assert(context, "Published flight-concierge Context document is missing.");
  assert(
    context.slug === CONTEXT_SLUG,
    `Unexpected Context slug: ${context.slug ?? "missing"}.`,
  );
  assert(
    context.groqFilter === CONTEXT_FILTER,
    "Published Context filter differs from source configuration.",
  );
  assert(
    context.instructions === CONTEXT_INSTRUCTIONS,
    "Published Context instructions differ from source configuration.",
  );

  const contextVisibleTypes = await client.fetch<string[]>(
    `array::unique(*[${CONTEXT_FILTER}]._type)`,
  );
  const expectedVisibleTypes = [
    "aircraftTemplate",
    "airport",
    "cabinProduct",
    "farePolicy",
    "flight",
    "membershipBenefit",
    "travelPolicy",
  ];
  assert(
    JSON.stringify([...contextVisibleTypes].sort()) ===
      JSON.stringify(expectedVisibleTypes),
    `Context exposed unexpected types: ${contextVisibleTypes.sort().join(", ")}.`,
  );

  const forbiddenVisible = await client.fetch<number>(
    `count(*[(${CONTEXT_FILTER}) && _type in ["seatState", "booking", "ticket", "sanity.agentContextConversation"]])`,
  );
  assert(
    forbiddenVisible === 0,
    `Context filter exposed ${forbiddenVisible} forbidden documents.`,
  );

  assert(
    token,
    "Sanity CLI user token is unavailable for Context endpoint verification.",
  );
  const initialContextResponse = await fetch(
    `https://api.sanity.io/v2026-03-03/context/mcp/${projectId}/${dataset}/${CONTEXT_SLUG}/initial-context?embeddings=true`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const initialContextBody = await initialContextResponse.text();
  const safeResponseDetail = initialContextBody
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/sk[A-Za-z0-9_-]{12,}/g, "[redacted]")
    .slice(0, 500);
  assert(
    initialContextResponse.ok,
    `Context initial-context endpoint returned HTTP ${initialContextResponse.status}: ${safeResponseDetail}`,
  );

  console.log(
    JSON.stringify(
      {
        projectId,
        dataset,
        counts,
        trackedDocuments,
        baselineDocuments,
        dynamicDocuments,
        dynamicDocumentGuardrail: MAX_DYNAMIC_DOCUMENTS,
        dynamicDocumentBudgetRemaining,
        verifiedFlights: flights.length,
        routeCounts: Object.fromEntries(routeCounts),
        inventoryRevision: DEMO_LAYOUT_REVISION,
        firstClassSeatLetters: ["A", "D", "G", "K"],
        layoutSeatsPerFlight: {
          first: 8,
          business: 20,
          economy: 108,
          total: 136,
        },
        operationalIntegrity: {
          sparseSeatClaims: counts.seatState,
          sparseSeatClaimGuardrail: MAX_SPARSE_SEAT_CLAIMS,
          bookings: counts.booking,
          tickets: counts.ticket,
          expiredOrphanedSeatClaims,
          legacyTripTypeDocuments,
        },
        insights: {
          conversations: counts.insightConversation,
          conversationGuardrail: MAX_INSIGHT_CONVERSATIONS,
        },
        context: {
          slug: CONTEXT_SLUG,
          visibleTypes: expectedVisibleTypes,
          forbiddenOperationalDocuments: forbiddenVisible,
          initialContextStatus: initialContextResponse.status,
        },
      },
      null,
      2,
    ),
  );
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Unknown verification error";
  console.error(`Verification failed: ${message}`);
  process.exitCode = 1;
});
