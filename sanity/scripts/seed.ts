import { getCliClient } from "sanity/cli";
import type { SanityDocumentStub } from "@sanity/client";
import {
  DEMO_LAYOUT_REVISION,
  generateAircraftSeats,
  generateCabinSections,
} from "./aircraftLayout";
import {
  CONTEXT_FILTER,
  CONTEXT_INSTRUCTIONS,
  CONTEXT_SLUG,
} from "./contextConfig";
import { buildDemoFlightDocuments } from "./demoFlightSchedule";
import {
  DEFAULT_DEMO_SEED_START_DATE,
  formatUtcDate,
  resolveQuotaSafeDemoSeedStartDate,
} from "./demoSeedWindow";
import {
  changedReconciliationFields,
  isRevisionConflict,
  type RevisionedDocument,
} from "./seedReconciliation";

type SeedDocument = SanityDocumentStub & { _id: string };

const client = getCliClient({ apiVersion: "2026-08-01" });
const dataset = client.config().dataset;
const projectId = client.config().projectId;

if (!dataset || !projectId)
  throw new Error("Sanity project and dataset configuration are required.");

const seedTimestamp = new Date().toISOString();

const cabinProducts: SeedDocument[] = [
  {
    _id: "cabin-product.first",
    _type: "cabinProduct",
    cabinClass: "first",
    name: "First Class Suites",
    description:
      "Eight private suites at the front of the aircraft with personalized service.",
    amenities: [
      "Private suite",
      "Priority airport experience",
      "Fine dining",
      "Premium lounge access",
    ],
    baggageCopy: "Two checked bags up to 32 kg each, plus two cabin bags.",
    visualTheme: "first",
  },
  {
    _id: "cabin-product.business",
    _type: "cabinProduct",
    cabinClass: "business",
    name: "Business Class",
    description:
      "A quiet premium cabin with lie-flat window seats and generous work space.",
    amenities: [
      "Priority boarding",
      "Lounge access",
      "Multi-course dining",
      "In-seat power",
    ],
    baggageCopy: "Two checked bags up to 32 kg each, plus two cabin bags.",
    visualTheme: "business",
  },
  {
    _id: "cabin-product.economy",
    _type: "cabinProduct",
    cabinClass: "economy",
    name: "Economy",
    description:
      "Comfortable six-across seating with a choice of standard or extra-legroom seats.",
    amenities: ["Complimentary meal", "Seatback entertainment", "USB power"],
    baggageCopy: "One checked bag up to 23 kg, plus one cabin bag.",
    visualTheme: "economy",
  },
];

const airports: SeedDocument[] = [
  {
    _id: "airport.dxb",
    _type: "airport",
    iataCode: "DXB",
    name: "Dubai International Airport",
    city: "Dubai",
    country: "United Arab Emirates",
    timezone: "Asia/Dubai",
    active: true,
  },
  {
    _id: "airport.lhr",
    _type: "airport",
    iataCode: "LHR",
    name: "London Heathrow Airport",
    city: "London",
    country: "United Kingdom",
    timezone: "Europe/London",
    active: true,
  },
  {
    _id: "airport.jfk",
    _type: "airport",
    iataCode: "JFK",
    name: "John F. Kennedy International Airport",
    city: "New York",
    country: "United States",
    timezone: "America/New_York",
    active: true,
  },
  {
    _id: "airport.sin",
    _type: "airport",
    iataCode: "SIN",
    name: "Singapore Changi Airport",
    city: "Singapore",
    country: "Singapore",
    timezone: "Asia/Singapore",
    active: true,
  },
  {
    _id: "airport.cdg",
    _type: "airport",
    iataCode: "CDG",
    name: "Paris Charles de Gaulle Airport",
    city: "Paris",
    country: "France",
    timezone: "Europe/Paris",
    active: true,
  },
];

const farePolicy: SeedDocument = {
  _id: "fare-policy.demo-v1",
  _type: "farePolicy",
  name: "Demo three-cabin seat pricing",
  revision: "demo-seat-fees-2026-08-v1",
  currency: "USD",
  proSeatDiscountPercent: 20,
  seatFeeRules: [
    [
      "economy-middle-standard",
      "economy",
      "middle",
      "standard",
      500,
      "Economy middle seat",
    ],
    [
      "economy-aisle-standard",
      "economy",
      "aisle",
      "standard",
      1000,
      "Economy aisle seat",
    ],
    [
      "economy-window-standard",
      "economy",
      "window",
      "standard",
      1200,
      "Economy window seat",
    ],
    [
      "economy-middle-extra",
      "economy",
      "middle",
      "extra-legroom",
      2500,
      "Economy extra-legroom seat",
    ],
    [
      "economy-aisle-extra",
      "economy",
      "aisle",
      "extra-legroom",
      2500,
      "Economy extra-legroom seat",
    ],
    [
      "economy-window-extra",
      "economy",
      "window",
      "extra-legroom",
      2500,
      "Economy extra-legroom seat",
    ],
    [
      "business-aisle-standard",
      "business",
      "aisle",
      "standard",
      2000,
      "Business aisle seat",
    ],
    [
      "business-window-lie-flat",
      "business",
      "window",
      "lie-flat",
      3000,
      "Business window lie-flat seat",
    ],
    [
      "first-centre-suite",
      "first",
      "center-suite",
      "suite",
      3500,
      "First Class centre suite",
    ],
    [
      "first-window-suite",
      "first",
      "window",
      "suite",
      4500,
      "First Class window suite",
    ],
  ].map(([key, cabinClass, position, product, feeMinor, label]) => ({
    _key: key,
    _type: "seatFeeRule",
    cabinClass,
    position,
    product,
    feeMinor,
    label,
  })),
  activeFrom: "2026-08-19T00:00:00.000Z",
  active: true,
};

const aircraft: SeedDocument = {
  _id: "aircraft-template.demo-three-cabin-v1",
  _type: "aircraftTemplate",
  name: "AeroContext three-cabin demonstrator",
  code: "DEMO-3CAB-V1",
  aircraftModel: "Demo Widebody",
  layoutVersion: DEMO_LAYOUT_REVISION,
  layoutStatus: "locked",
  active: true,
  cabinSections: generateCabinSections(),
};

const conciergeContent: SeedDocument[] = [
  {
    _id: "travel-policy.demo-booking",
    _type: "travelPolicy",
    title: "Booking changes and refunds",
    policyKey: "booking-changes-refunds",
    summary:
      "AeroDesk issues demonstration tickets only. Confirmed demo bookings cannot be changed or cancelled in the app, and no real flight payment is taken, so there is no monetary refund.",
    details: [
      "The demo supports one traveler on a one-way or round trip in one shared cabin class.",
      "A selected itinerary and its seats are protected for ten minutes before confirmation.",
      "Before confirmation, the traveler can change the selection or let the hold expire.",
      "After confirmation, cancellation and rebooking are not implemented; start a new search to make another demo booking.",
      "Flights and seat inventory are demonstration data, not live airline inventory.",
    ],
    commonQuestions: [
      {
        _key: "refund-policy",
        _type: "policyFaq",
        questionKey: "refund-policy",
        question: "What is the refund policy?",
        answer:
          "No real flight payment is charged, so there is no money to refund. A confirmed demo ticket cannot be cancelled or refunded in the app; start a new search if you want to create another demo booking.",
        searchTerms: ["refund", "money back", "refund my ticket"],
      },
      {
        _key: "change-or-cancel",
        _type: "policyFaq",
        questionKey: "change-or-cancel",
        question: "Can I change or cancel a confirmed booking?",
        answer:
          "Not in this demo. Confirmed demo tickets are immutable and the app does not implement cancellation or rebooking. You can start a new search and create another demo booking.",
        searchTerms: [
          "change flight",
          "cancel flight",
          "rebook",
          "move my flight",
        ],
      },
      {
        _key: "seat-hold",
        _type: "policyFaq",
        questionKey: "seat-hold",
        question: "How long are my flight and seats held?",
        answer:
          "The selected itinerary, fare and seats are held for ten minutes. If the hold expires before confirmation, availability and pricing must be checked again.",
        searchTerms: [
          "hold time",
          "seat hold",
          "fare expiry",
          "reservation timer",
        ],
      },
      {
        _key: "trip-support",
        _type: "policyFaq",
        questionKey: "trip-support",
        question: "Can I book a one-way or round trip?",
        answer:
          "Yes. The demo supports one traveler on either a one-way or round trip. A round trip uses the same cabin on both segments, and mixed-cabin itineraries are not available.",
        searchTerms: ["one way", "round trip", "return flight", "mixed cabin"],
      },
    ],
    effectiveFrom: "2026-08-19",
    active: true,
  },
  {
    _id: "travel-policy.dummy-payment",
    _type: "travelPolicy",
    title: "Travel preparation and dummy payment",
    policyKey: "travel-preparation-payment",
    summary:
      "Checkout collects only the traveler’s full legal name and simulates payment. This demo does not provide airline check-in or issue a real boarding pass.",
    details: [
      "Never request a card number, CVV, billing address, passport, or date of birth.",
      "The success and decline controls exist only to demonstrate booking state transitions.",
      "Baggage allowances are cabin-specific and are published on each cabin product.",
      "The My Trips page displays the confirmed demo ticket; it is not a real boarding pass.",
    ],
    commonQuestions: [
      {
        _key: "baggage-allowance",
        _type: "policyFaq",
        questionKey: "baggage-allowance",
        question: "What baggage is included?",
        answer:
          "Baggage is cabin-specific. Use the current baggage allowance published on the matching Economy, Business or First Class cabin product. This demo does not sell additional baggage.",
        searchTerms: [
          "bags",
          "luggage",
          "checked bag",
          "cabin bag",
          "carry on",
        ],
      },
      {
        _key: "check-in",
        _type: "policyFaq",
        questionKey: "check-in",
        question: "How does check-in work for this demo flight?",
        answer:
          "Airline check-in is not implemented. After the dummy booking is confirmed, My Trips shows a demo ticket, but the app does not issue a real boarding pass or support airport check-in.",
        searchTerms: [
          "check in",
          "check-in time",
          "boarding pass",
          "airport check-in",
        ],
      },
      {
        _key: "travel-documents",
        _type: "policyFaq",
        questionKey: "travel-documents",
        question: "What passenger or travel documents do I need?",
        answer:
          "The demo checkout asks only for the traveler’s full legal name. Do not provide a passport, date of birth, visa or payment details in chat. Real-world entry and travel-document requirements are outside this demo.",
        searchTerms: [
          "passport",
          "visa",
          "documents",
          "date of birth",
          "traveler details",
        ],
      },
      {
        _key: "dummy-payment",
        _type: "policyFaq",
        questionKey: "dummy-payment",
        question: "Is the flight payment real?",
        answer:
          "No. Checkout is a clearly labelled simulator. It never asks for or processes a real card number, CVV or billing address; the success and decline options only demonstrate booking state changes.",
        searchTerms: [
          "payment",
          "credit card",
          "charged",
          "dummy checkout",
          "test payment",
        ],
      },
    ],
    effectiveFrom: "2026-08-19",
    active: true,
  },
  {
    _id: "membership-benefit.ai-concierge",
    _type: "membershipBenefit",
    name: "AI flight concierge",
    featureKey: "ai_concierge",
    description:
      "Pro members can use a text concierge to find and compare eligible demo flights.",
    terms: [
      "Access is enforced by Clerk on the server.",
      "The concierge may search and hold seats but cannot complete dummy payment.",
    ],
    commonQuestions: [
      {
        _key: "concierge-access",
        _type: "policyFaq",
        questionKey: "concierge-access",
        question: "Who can use the flight concierge?",
        answer:
          "The text concierge is included with AeroDesk Pro. Access is checked through Clerk on the server before any model or Sanity Context request is made.",
        searchTerms: ["concierge access", "who can use ai", "pro concierge"],
      },
      {
        _key: "concierge-scope",
        _type: "policyFaq",
        questionKey: "concierge-scope",
        question: "What can the flight concierge do?",
        answer:
          "It can search published demo flights and policies, compare cabins and fares, check live seats, prepare a quote and request an approved ten-minute reservation. Traveler details and dummy payment remain on the checkout screen.",
        searchTerms: ["what can you do", "book in chat", "concierge help"],
      },
    ],
    active: true,
  },
  {
    _id: "membership-benefit.seat-discount",
    _type: "membershipBenefit",
    name: "20% seat-selection discount",
    featureKey: "seat_selection_discount",
    description:
      "Pro members save 20% on paid seat-selection surcharges in every cabin.",
    terms: [
      "Base cabin fares are never discounted.",
      "Clerk entitlement checks and server pricing are authoritative.",
    ],
    commonQuestions: [
      {
        _key: "discount-scope",
        _type: "policyFaq",
        questionKey: "discount-scope",
        question: "What does the Pro discount apply to?",
        answer:
          "Pro saves 20% on paid seat-selection surcharges only. Base Economy, Business and First Class fares are not discounted.",
        searchTerms: [
          "pro discount",
          "fare discount",
          "seat discount",
          "20 percent",
        ],
      },
      {
        _key: "eligible-cabins",
        _type: "policyFaq",
        questionKey: "eligible-cabins",
        question: "Which cabins receive the Pro seat discount?",
        answer:
          "The 20% discount applies to eligible paid seat-selection fees in Economy, Business and First Class. The server calculates the discount from the current Clerk entitlement.",
        searchTerms: [
          "economy discount",
          "business discount",
          "first class discount",
        ],
      },
    ],
    active: true,
  },
];

const contextDocument: SeedDocument = {
  _id: "flight-concierge",
  _type: "sanity.agentContext",
  version: "1",
  name: "Flight Concierge",
  slug: { _type: "slug", current: CONTEXT_SLUG },
  groqFilter: CONTEXT_FILTER,
  instructions: CONTEXT_INSTRUCTIONS,
};

const configuredStart = process.env.SEED_START_DATE;
const startDate = resolveQuotaSafeDemoSeedStartDate(configuredStart);

const seats = generateAircraftSeats();

async function createIfMissing(
  documents: SeedDocument[],
  label: string,
  visibility: "async" | "sync" = "async",
) {
  const batchSize = 300;
  for (let offset = 0; offset < documents.length; offset += batchSize) {
    const transaction = client.transaction();
    for (const document of documents.slice(offset, offset + batchSize)) {
      transaction.createIfNotExists(document);
    }
    await transaction.commit({ visibility });
  }
  console.log(`Seeded or preserved ${documents.length} ${label}.`);
}

async function reconcilePublishedFields(
  documentId: string,
  desired: Record<string, unknown>,
  initial?: RevisionedDocument,
) {
  let current = initial;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    current ??= await client.getDocument<RevisionedDocument>(documentId);
    if (!current)
      throw new Error(`Cannot reconcile missing document ${documentId}.`);

    const changedFields = changedReconciliationFields(current, desired);
    if (Object.keys(changedFields).length === 0) return false;

    try {
      await client
        .patch(documentId)
        .ifRevisionId(current._rev)
        .set(changedFields)
        .commit({ visibility: "sync" });
      return true;
    } catch (error: unknown) {
      if (!isRevisionConflict(error) || attempt === 3) throw error;
      current = undefined;
    }
  }
  return false;
}

async function reconcileContextDocument() {
  await client
    .transaction()
    .createIfNotExists(contextDocument)
    .commit({ visibility: "sync" });
  const changed = await reconcilePublishedFields(contextDocument._id, {
    version: contextDocument.version,
    name: contextDocument.name,
    slug: contextDocument.slug,
    groqFilter: contextDocument.groqFilter,
    instructions: contextDocument.instructions,
  });
  console.log(
    changed
      ? "Reconciled the published flight-concierge Context configuration."
      : "Published flight-concierge Context configuration already matches.",
  );
}

async function reconcileConciergeContent() {
  const documentIds = conciergeContent.map((document) => document._id);
  const currentDocuments = await client.fetch<RevisionedDocument[]>(
    `*[_id in $documentIds]`,
    { documentIds },
  );
  if (currentDocuments.length !== conciergeContent.length) {
    throw new Error(
      `Expected ${conciergeContent.length} concierge content documents before reconciliation, found ${currentDocuments.length}.`,
    );
  }

  const currentById = new Map(
    currentDocuments.map((document) => [document._id, document]),
  );
  let patched = 0;
  for (const document of conciergeContent) {
    const { _id, _type, ...desiredFields } = document;
    const changed = await reconcilePublishedFields(
      _id,
      desiredFields,
      currentById.get(_id),
    );
    if (changed) patched += 1;
  }
  console.log(
    `Reconciled ${patched} concierge content documents; ${conciergeContent.length - patched} already matched.`,
  );
}

async function reconcileFlightLocalTimes(
  flightSeeds: ReturnType<typeof buildDemoFlightDocuments>,
) {
  const flightIds = flightSeeds.map((flight) => flight._id);
  const currentFlights = await client.fetch<RevisionedDocument[]>(
    `*[_type == "flight" && _id in $flightIds]{
      _id,
      _rev,
      departureLocalTime,
      arrivalLocalTime
    }`,
    { flightIds },
  );
  if (currentFlights.length !== flightSeeds.length) {
    throw new Error(
      `Expected ${flightSeeds.length} fixed-window flights before local-time reconciliation, found ${currentFlights.length}.`,
    );
  }

  const currentById = new Map(
    currentFlights.map((flight) => [flight._id, flight]),
  );
  let patched = 0;
  const batchSize = 10;
  for (let offset = 0; offset < flightSeeds.length; offset += batchSize) {
    const results = await Promise.all(
      flightSeeds.slice(offset, offset + batchSize).map((flight) =>
        reconcilePublishedFields(
          flight._id,
          {
            departureLocalTime: flight.departureLocalTime,
            arrivalLocalTime: flight.arrivalLocalTime,
          },
          currentById.get(flight._id),
        ),
      ),
    );
    patched += results.filter(Boolean).length;
  }
  console.log(
    `Reconciled local-time fields on ${patched} flights; ${flightSeeds.length - patched} already matched.`,
  );
}

async function main() {
  const fixtures = [
    ...airports,
    ...cabinProducts,
    farePolicy,
    aircraft,
    ...conciergeContent,
  ];

  await createIfMissing(fixtures, "catalogue and concierge documents", "sync");
  await reconcileConciergeContent();
  await reconcileContextDocument();

  const flightSeeds = buildDemoFlightDocuments(startDate, {
    seats,
    aircraftId: aircraft._id,
    farePolicyId: farePolicy._id,
    farePolicyRevision: farePolicy.revision,
    inventoryRevision: DEMO_LAYOUT_REVISION,
    openedForSaleAt: seedTimestamp,
  });

  await createIfMissing(flightSeeds, "flight documents", "sync");
  await reconcileFlightLocalTimes(flightSeeds);

  console.log(
    "Created 0 seat-state documents; real holds and bookings use sparse claims.",
  );

  console.log(
    `Seed complete for project ${projectId}, dataset ${dataset}, starting ${formatUtcDate(startDate)} (quota-safe fixed window ${DEFAULT_DEMO_SEED_START_DATE}).`,
  );
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown seed error";
  console.error(`Seed failed: ${message}`);
  process.exitCode = 1;
});
