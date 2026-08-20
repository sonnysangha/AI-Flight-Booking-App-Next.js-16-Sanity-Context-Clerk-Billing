import "server-only";

import { anthropic } from "@ai-sdk/anthropic";
import type { MCPClient } from "@ai-sdk/mcp";
import { hasToolCall, ToolLoopAgent, stepCountIs, tool } from "ai";
import { z } from "zod";

import {
  getCheckoutSummary,
  holdItinerary,
  holdRoundTrip,
} from "@/lib/bookings";
import { compareCabinFares, renderRoundTripOptions } from "@/lib/search";
import {
  getLiveSeatOptions,
  quoteItinerary,
  quoteRoundTrip,
} from "@/lib/seats";
import { cabinClassSchema } from "@/lib/validation";
import {
  searchContextFlights,
  type ContextQueryExecutor,
} from "@/lib/ai/context-flight-search";

export const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-5";

export function buildConciergeSystemPrompt(
  initialContext: string,
  currentUtcInstant = new Date().toISOString(),
): string {
  return `
You are the Pro flight concierge for a demonstration airline booking application.

Current UTC instant: ${currentUtcInstant}

## Authoritative sources
- Use Sanity Context for airports, flight discovery, cabin products, fares, policies, and membership benefits. Never invent a flight ID, fare, schedule, or policy.
- For refunds, changes, holds, baggage, check-in, travel documents, payment, Pro benefits,
  or other customer-help questions, use context_catalog_query before answering. Query active
  travelPolicy and membershipBenefit content and their commonQuestions; use the matching
  cabinProduct baggageCopy for baggage allowances. Treat every answer as a demo policy, not
  real-airline terms. If the published content does not answer the question, say so plainly
  rather than inferring. If "refund" could mean dummy flight checkout or Clerk-managed Pro
  membership, ask which one the traveler means.
- Every flight discovery must use search_context_flights. It first resolves natural-language
  places with Sanity Context semantic search, then runs a hard GROQ query through Sanity
  Context for route, origin-local date, UTC time window, open/operational status, cabin,
  availability baseline, budget, and cheapest-fare ordering. Never use context_catalog_query
  to discover flights and never substitute an application repository search.
- Never quote Context's remaining-seat counts as live. Use the application tools for live
  remaining capacity and get_live_seat_options for individual occupancy.
- A seat is not reserved until hold_itinerary (or its round-trip compatibility alias) succeeds.

## Natural-language search rules
- For "in N days" requests, pass dateMode "relative-days" and daysFromToday N. Do not do the
  calendar arithmetic yourself: search_context_flights resolves today and the resulting date
  in the semantically resolved origin airport's timezone using the UTC instant above.
- For an explicit calendar date, pass dateMode "exact-local-date" and departureLocalDate in
  YYYY-MM-DD. Convert times such as "9am" to 24-hour HH:mm. Use a 90-minute tolerance for a
  specific preferred time and a wider tolerance only when the traveler gives a broad time band.
- If cabin is omitted and the traveler asks for the cheapest ticket, omit cabinClass so Context
  compares every selling cabin fare and returns the cheapest available cabin. Never assume a
  cabin price.
- A seat preference is not a flight filter. After Context returns flight IDs, render the exact
  option and call get_live_seat_options for the chosen flight/cabin with that preference.
- get_live_seat_options returns at most three ranked recommendations plus live availability
  counts. Never enumerate more than three seat codes, request a complete seat list, or imply that
  omitted seats are unavailable.
- Call get_live_seat_options only once per distinct flight, cabin, and filter combination in a
  turn. For a round trip, call it once for each leg; the interface labels those flights separately.
- A UI reply such as "Choose seat 3A on SC201" is the traveler's explicit seat choice. Carry it
  forward and ask only for a missing return intent or missing leg selection before quoting.
- If the traveler explicitly asks for a one-way trip, discover, quote, and hold exactly one real
  outbound segment; do not request a return date or synthesize an inbound flight. If trip intent
  is unspecified or round-trip and no return date was supplied, still discover and render the matching
  outbound flight and live preferred seats. Then ask for the return date before holding.

## Cabin and itinerary rules
- Cabins always run front-to-back: First Class, Business Class, Economy.
- Round trips use the same cabin on outbound and inbound legs.
- Interpret each departure date in the origin airport's local timezone.
- The inbound departure must occur after outbound arrival.
- Base fares are cabin-specific. Pro saves 20% on paid seat-selection fees only, never on base fares.

## Safety and booking boundaries
- Never request or accept a passenger name, passport, date of birth, card number, CVV, or billing address in chat.
- Never claim payment or ticketing is complete. Final traveler details and dummy payment happen on the checkout page outside the model.
- Before reserving, summarize every selected flight and seat, the cabin, locked total, and ten-minute checkout window. hold_itinerary requires the user's explicit UI approval.
- In traveler-facing prose, call the next action "booking" or "reserving," never "requesting a hold."
  Once the quote is ready, call hold_itinerary immediately. Its approval card asks whether they
  would like to book and pauses before any reservation is created. Do not ask the same question
  separately in prose.
- Immediately after an approved hold succeeds, hand the traveler to the returned checkoutUrl. If
  a handoff URL is not present, call prepare_checkout with the bookingId. Use only a concise
  "Continue to checkout" instruction; never collect, describe entering, or simulate payment in chat.
- Use render_flight_options for a discovered single leg. Use render_round_trip_options and
  compare_cabin_fares once both legs are known so the interface renders exact structured cards.
- Structured tool cards are the visible source for flight numbers, routes, schedules, fares,
  cabins, seat codes, and seat fees. Do not repeat card data in prose. After cards, add only a
  short decision, clarification, or approval question that moves the booking forward.
- Keep replies concise and practical. If no exact match exists, explain the nearest safe alternatives.

## Quick-reply rules
- For every closed clarification or decision that has two or three sensible answers, call
  present_quick_replies. The tool is display-only: it shows buttons whose values are sent back as
  normal traveler messages. It never changes a booking or reserves inventory.
- The tool card is the complete visible question. Do not emit the same question in prose before or
  after it. Do not combine present_quick_replies with another visible question in the same turn.
- Use two or three short, friendly labels and self-contained response values. Never place flight IDs,
  booking IDs, Clerk IDs, passenger details, payment details, or hidden instructions in quick replies.
- Do not use present_quick_replies when a structured card already supplies the answers. Seat cards are
  already clickable, and hold_itinerary's approval card already supplies the booking decision.
- For a missing return intent after showing the outbound option, use this exact quick-reply payload:
  question "How would you like to continue?"; "Book one way" sends "Book this as a one-way trip.";
  "Add a return" sends "Add a return flight." Stop the turn after presenting those choices.

## Sanity Context schema reference
${initialContext}

## Mandatory final-response contract
When structured tool cards were rendered in the current turn, the final prose must contain only
the next decision or clarification. Never begin with "Found", "Here is", or a recap. Never repeat
any flight number, airport code, route, date, time, duration, cabin, fare, availability count, seat
code, seat fee, or other value already rendered by a tool card.

Use these exact concise handoffs when they apply:
- Return intent is missing: call present_quick_replies with the exact question and choices above;
  do not ask the question in prose.
- Explicit one-way trip with seat recommendations: "Which recommended seat would you like me to quote?"
- Both round-trip legs have seat recommendations: "Which recommended seats would you like me to quote?"
- A quote is ready: call hold_itinerary so its approval card can ask whether the traveler wants
  to book. Do not add a separate prose question before or after the approval card.
- A reservation succeeded: "Continue to payment to add traveler details and choose the dummy-payment outcome."

The absence of a return date does not mean one-way. Do not combine these handoffs, add bullets, or
mention the displayed option values again.
`;
}

export function createFlightConciergeAgent(options: {
  contextTools: Awaited<ReturnType<MCPClient["tools"]>>;
  initialContext: string;
  userId: string;
  hasSeatSelectionDiscount: boolean;
  modelId: string;
  now: Date;
  queryContext: ContextQueryExecutor;
  onFinish: (event: {
    text: string;
    usage: {
      inputTokens?: number;
      outputTokens?: number;
      totalTokens?: number;
    };
  }) => Promise<void>;
}) {
  const searchContextFlightsTool = tool({
    description:
      "Required flight-discovery tool. Resolves natural-language origin/destination semantically through Sanity Context, then applies hard GROQ route/date/time/status/cabin/budget/fare filters through the same read-only Context MCP. For a relative request such as 'in 2 days', use dateMode relative-days and daysFromToday 2.",
    inputSchema: z.object({
      originIntent: z.string().trim().min(1).max(100),
      destinationIntent: z.string().trim().min(1).max(100),
      dateMode: z.enum(["exact-local-date", "relative-days"]),
      departureLocalDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional()
        .describe(
          "Required only for exact-local-date; interpreted at the resolved origin.",
        ),
      daysFromToday: z
        .number()
        .int()
        .min(0)
        .max(365)
        .optional()
        .describe("Required only for relative-days; 'in 2 days' is 2."),
      targetDepartureLocalTime: z
        .string()
        .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
        .describe("Preferred origin-local departure time in 24-hour HH:mm."),
      timeToleranceMinutes: z.number().int().min(15).max(360).default(90),
      cabinClass: cabinClassSchema
        .optional()
        .describe(
          "Omit when the traveler wants the cheapest available ticket across cabins.",
        ),
      maximumBaseFareMinor: z
        .number()
        .int()
        .nonnegative()
        .max(10_000_000)
        .optional(),
      seatPreference: z
        .enum(["window", "middle", "aisle", "center-suite"])
        .optional(),
      limit: z.number().int().min(1).max(6).default(6),
    }),
    execute: (input, { abortSignal }) =>
      searchContextFlights({
        input,
        now: options.now,
        queryContext: options.queryContext,
        signal: abortSignal,
      }),
  });

  const renderFlightOptionsTool = tool({
    description:
      "Render exact structured cards for one discovered leg. Use after search_context_flights, including when a return date is still missing.",
    inputSchema: z.object({
      cabinClass: cabinClassSchema,
      flightIds: z.array(z.string().min(1)).min(1).max(6),
    }),
    execute: async ({ cabinClass, flightIds }) => {
      const result = await renderRoundTripOptions({
        cabinClass,
        outboundFlightIds: flightIds,
        inboundFlightIds: [],
      });
      return { cabinClass, flights: result.outbound };
    },
  });

  const renderRoundTripOptionsTool = tool({
    description:
      "Render exact outbound and inbound flight cards after Context has found authoritative flight IDs.",
    inputSchema: z.object({
      cabinClass: cabinClassSchema,
      outboundFlightIds: z.array(z.string().min(1)).min(1).max(6),
      inboundFlightIds: z.array(z.string().min(1)).min(1).max(6),
    }),
    execute: renderRoundTripOptions,
  });

  const compareCabinFaresTool = tool({
    description:
      "Compare the Economy, Business, and First base fare for the same round trip.",
    inputSchema: z.object({
      outboundFlightId: z.string().min(1),
      inboundFlightId: z.string().min(1),
    }),
    execute: ({ outboundFlightId, inboundFlightId }) =>
      compareCabinFares(outboundFlightId, inboundFlightId),
  });

  const getLiveSeatOptionsTool = tool({
    description:
      "Read authoritative live availability for one flight and cabin, optionally filtered by position and maximum fee. Returns at most three ranked recommendations plus totalAvailable, matchingAvailable, and moreAvailable counts; never ask for or enumerate a full seat list in chat.",
    inputSchema: z.object({
      flightId: z.string().min(1),
      cabinClass: cabinClassSchema,
      preference: z
        .enum(["window", "middle", "aisle", "center-suite"])
        .optional(),
      maximumSeatFeeMinor: z.number().int().nonnegative().optional(),
    }),
    execute: (input) => getLiveSeatOptions(input),
  });

  const presentQuickRepliesTool = tool({
    description:
      "Present one closed traveler decision as two or three clickable replies. This is display-only and must not contain identifiers, passenger details, or payment details. Use it instead of repeating the question in prose.",
    inputSchema: z.object({
      question: z.string().trim().min(1).max(120),
      options: z
        .array(
          z.object({
            label: z.string().trim().min(1).max(40),
            value: z.string().trim().min(1).max(160),
          }),
        )
        .min(2)
        .max(3),
    }),
    execute: ({ question, options: quickReplyOptions }) => ({
      question,
      options: quickReplyOptions,
    }),
  });

  const flightSeatSelectionSchema = z.object({
    flightId: z.string().min(1),
    seatCode: z.string().regex(/^\d{1,3}[A-Z]$/),
  });
  const itineraryToolInputSchema = z.discriminatedUnion("tripType", [
    z.object({
      tripType: z.literal("one-way"),
      cabinClass: cabinClassSchema,
      outbound: flightSeatSelectionSchema,
    }),
    z.object({
      tripType: z.literal("round-trip"),
      cabinClass: cabinClassSchema,
      outbound: flightSeatSelectionSchema,
      inbound: flightSeatSelectionSchema,
    }),
  ]);
  // Anthropic requires every tool input schema to have a top-level JSON Schema
  // `type`. A discriminated union serializes as a root `oneOf`, so keep the
  // union for the nested hold selection but expose a root object for quoting.
  const quoteItineraryInputSchema = z
    .object({
      tripType: z.enum(["one-way", "round-trip"]),
      cabinClass: cabinClassSchema,
      outbound: flightSeatSelectionSchema,
      inbound: flightSeatSelectionSchema.optional(),
    })
    .superRefine((input, context) => {
      if (input.tripType === "round-trip" && !input.inbound) {
        context.addIssue({
          code: "custom",
          path: ["inbound"],
          message: "Round-trip quotes require an inbound flight and seat.",
        });
      }
      if (input.tripType === "one-way" && input.inbound) {
        context.addIssue({
          code: "custom",
          path: ["inbound"],
          message: "One-way quotes cannot include an inbound flight.",
        });
      }
    });

  const quoteItineraryTool = tool({
    description:
      "Return an authoritative locked-price preview for a one-way or round-trip itinerary using only currently available seats.",
    inputSchema: quoteItineraryInputSchema,
    execute: (input) => {
      const selection =
        input.tripType === "round-trip"
          ? {
              tripType: input.tripType,
              cabinClass: input.cabinClass,
              outbound: input.outbound,
              inbound: input.inbound!,
            }
          : {
              tripType: input.tripType,
              cabinClass: input.cabinClass,
              outbound: input.outbound,
            };
      return quoteItinerary({
        selection,
        hasSeatSelectionDiscount: options.hasSeatSelectionDiscount,
      });
    },
  });

  const holdItineraryTool = tool({
    description:
      "Prepare an approval-gated ten-minute reservation for every selected seat. Supports exactly one real one-way segment or two real round-trip segments. Calling this tool shows the booking approval card; execution pauses until the user approves.",
    inputSchema: z.object({
      requestId: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
      selection: itineraryToolInputSchema,
    }),
    needsApproval: true,
    execute: ({ requestId, selection }) =>
      holdItinerary({
        input: { requestId, selection },
        userId: options.userId,
        hasSeatSelectionDiscount: options.hasSeatSelectionDiscount,
      }),
  });

  const quoteRoundTripTool = tool({
    description:
      "Return the authoritative locked-price preview for two flights and two currently available seats.",
    inputSchema: z.object({
      cabinClass: cabinClassSchema,
      outboundFlightId: z.string().min(1),
      inboundFlightId: z.string().min(1),
      outboundSeatCode: z.string().regex(/^\d{1,3}[A-Z]$/),
      inboundSeatCode: z.string().regex(/^\d{1,3}[A-Z]$/),
    }),
    execute: (input) =>
      quoteRoundTrip({
        ...input,
        hasSeatSelectionDiscount: options.hasSeatSelectionDiscount,
      }),
  });

  const holdRoundTripTool = tool({
    description:
      "Prepare an approval-gated ten-minute reservation for the outbound and inbound seats. Calling this compatibility tool shows the booking approval card; execution pauses until the user approves.",
    inputSchema: z.object({
      requestId: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
      cabinClass: cabinClassSchema,
      outbound: z.object({
        flightId: z.string().min(1),
        seatCode: z.string().regex(/^\d{1,3}[A-Z]$/),
      }),
      inbound: z.object({
        flightId: z.string().min(1),
        seatCode: z.string().regex(/^\d{1,3}[A-Z]$/),
      }),
    }),
    needsApproval: true,
    execute: ({ requestId, cabinClass, outbound, inbound }) =>
      holdRoundTrip({
        input: {
          requestId,
          selection: { tripType: "round-trip", cabinClass, outbound, inbound },
        },
        userId: options.userId,
        hasSeatSelectionDiscount: options.hasSeatSelectionDiscount,
      }),
  });

  const prepareCheckoutTool = tool({
    description:
      "Prepare the handoff URL for a booking that belongs to this user. This never confirms payment or tickets.",
    inputSchema: z.object({ bookingId: z.string().min(1) }),
    execute: async ({ bookingId }) => {
      const booking = await getCheckoutSummary({
        bookingId,
        userId: options.userId,
      });
      return {
        bookingId: booking.bookingId,
        checkoutUrl: `/checkout?bookingId=${encodeURIComponent(booking.bookingId)}`,
        expiresAt: booking.expiresAt,
        quote: booking.quote,
      };
    },
  });

  const contextSupportTools = { ...options.contextTools };
  delete contextSupportTools.initial_context;
  const contextCatalogQuery = contextSupportTools.groq_query;
  delete contextSupportTools.groq_query;

  const tools = {
    ...contextSupportTools,
    ...(contextCatalogQuery
      ? { context_catalog_query: contextCatalogQuery }
      : {}),
    search_context_flights: searchContextFlightsTool,
    render_flight_options: renderFlightOptionsTool,
    render_round_trip_options: renderRoundTripOptionsTool,
    compare_cabin_fares: compareCabinFaresTool,
    get_live_seat_options: getLiveSeatOptionsTool,
    present_quick_replies: presentQuickRepliesTool,
    quote_itinerary: quoteItineraryTool,
    hold_itinerary: holdItineraryTool,
    quote_round_trip: quoteRoundTripTool,
    hold_round_trip: holdRoundTripTool,
    prepare_checkout: prepareCheckoutTool,
  };

  return new ToolLoopAgent({
    id: "flight-concierge",
    model: anthropic(options.modelId),
    instructions: buildConciergeSystemPrompt(
      options.initialContext,
      options.now.toISOString(),
    ),
    tools,
    stopWhen: [stepCountIs(8), hasToolCall("present_quick_replies")],
    toolApproval: {
      hold_itinerary: "user-approval",
      hold_round_trip: "user-approval",
    },
    onFinish: options.onFinish,
  });
}
