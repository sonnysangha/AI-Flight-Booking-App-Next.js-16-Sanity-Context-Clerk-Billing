import { z } from "zod";

import { AppError } from "@/lib/errors";
import { CABIN_CLASSES } from "@/lib/types";

const isoLocalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in YYYY-MM-DD format")
  .refine(isValidLocalDate, "Date is not valid");

const iataCode = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .pipe(z.string().regex(/^[A-Z]{3}$/, "Use a three-letter IATA code"));

export const cabinClassSchema = z.enum(CABIN_CLASSES);

const flightSearchBaseSchema = z.object({
  originIata: iataCode,
  destinationIata: iataCode,
  departDate: isoLocalDate,
  cabinClass: cabinClassSchema,
  maxBudgetMinor: z.number().int().positive().max(10_000_000).optional(),
  preferredTime: z.enum(["morning", "afternoon", "evening"]).optional(),
});

const strictFlightSearchSchema = z.discriminatedUnion("tripType", [
  flightSearchBaseSchema
    .extend({
      tripType: z.literal("one-way"),
    })
    .strict(),
  flightSearchBaseSchema
    .extend({
      tripType: z.literal("round-trip"),
      returnDate: isoLocalDate,
    })
    .strict(),
]);

export const flightSearchInputSchema = z
  .preprocess((input) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) return input;
    const record = input as Record<string, unknown>;
    return record.tripType ? input : { ...record, tripType: "round-trip" };
  }, strictFlightSearchSchema)
  .superRefine((value, context) => {
    if (value.originIata === value.destinationIata) {
      context.addIssue({
        code: "custom",
        path: ["destinationIata"],
        message: "Origin and destination must be different",
      });
    }
    if (
      value.tripType === "round-trip" &&
      compareLocalDates(value.returnDate, value.departDate) < 0
    ) {
      context.addIssue({
        code: "custom",
        path: ["returnDate"],
        message: "Return date cannot be before the departure date",
      });
    }
  });

/* The preprocessor preserves the legacy round-trip request shape while every
 * successfully parsed value becomes an explicit discriminated itinerary. */

const flightSelectionSchema = z.object({
  flightId: z.string().trim().min(1).max(200),
  seatCode: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.string().regex(/^\d{1,3}[A-Z]$/, "Seat code is not valid")),
});

const oneWaySelectionSchema = z
  .object({
    tripType: z.literal("one-way"),
    cabinClass: cabinClassSchema,
    outbound: flightSelectionSchema,
  })
  .strict();

const roundTripSelectionSchema = z
  .object({
    tripType: z.literal("round-trip"),
    cabinClass: cabinClassSchema,
    outbound: flightSelectionSchema,
    inbound: flightSelectionSchema,
  })
  .strict();

export const holdItineraryInputSchema = z
  .preprocess((input) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) return input;
    const record = input as Record<string, unknown>;
    const selection = record.selection;
    if (!selection || typeof selection !== "object" || Array.isArray(selection)) return input;
    const selectionRecord = selection as Record<string, unknown>;
    if (selectionRecord.tripType) return input;
    return {
      ...record,
      selection: { ...selectionRecord, tripType: "round-trip" },
    };
  }, z.object({
    requestId: z
      .string()
      .trim()
      .min(8)
      .max(128)
      .regex(/^[A-Za-z0-9_-]+$/, "Request ID contains unsupported characters"),
    selection: z.discriminatedUnion("tripType", [
      oneWaySelectionSchema,
      roundTripSelectionSchema,
    ]),
  }))
  .superRefine((value, context) => {
    if (
      value.selection.tripType === "round-trip" &&
      value.selection.outbound.flightId === value.selection.inbound.flightId
    ) {
      context.addIssue({
        code: "custom",
        path: ["selection", "inbound", "flightId"],
        message: "Outbound and inbound flights must be different",
      });
    }
  });

export const holdRoundTripInputSchema = holdItineraryInputSchema;

export const bookingIdSchema = z.string().trim().min(1).max(200);

export const confirmDemoBookingInputSchema = z.object({
  bookingId: bookingIdSchema,
  passenger: z.object({
    fullName: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(
        /^[\p{L}\p{M} .'-]+$/u,
        "Full name may only contain letters, spaces, apostrophes, periods, and hyphens",
      ),
  }),
  paymentScenario: z.enum(["success", "decline"]),
});

export const seatOptionsQuerySchema = z.object({
  flightId: z.string().trim().min(1).max(200),
  cabinClass: cabinClassSchema,
  preference: z.enum(["window", "middle", "aisle", "center-suite"]).optional(),
  maximumSeatFeeMinor: z.coerce.number().int().nonnegative().max(100_000).optional(),
});

export const upcomingFlightsQuerySchema = z
  .object({
    originIata: iataCode.optional(),
    destinationIata: iataCode.optional(),
    cabinClass: cabinClassSchema.default("economy"),
    cursor: z.string().trim().min(1).max(1_024).optional(),
    limit: z.coerce.number().int().min(1).max(24).default(12),
  })
  .superRefine((value, context) => {
    if (value.originIata && value.destinationIata && value.originIata === value.destinationIata) {
      context.addIssue({
        code: "custom",
        path: ["destinationIata"],
        message: "Origin and destination must be different",
      });
    }
  });

export const conciergeRequestSchema = z.object({
  id: z.string().trim().min(8).max(128).optional(),
  messages: z.array(z.unknown()).min(1).max(50),
});

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError("BAD_REQUEST", "Request body must be valid JSON.", 400);
  }
}

export function isValidLocalDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function compareLocalDates(left: string, right: string): number {
  return left.localeCompare(right);
}
