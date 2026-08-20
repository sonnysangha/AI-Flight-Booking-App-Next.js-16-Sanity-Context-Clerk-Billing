import {formatInTimeZone, fromZonedTime} from "date-fns-tz";
import {z} from "zod";

import type {CabinClass, SeatPosition} from "@/lib/types";

const LOCAL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const airportSchema = z.object({
  _id: z.string().min(1),
  iataCode: z.string().regex(/^[A-Z]{3}$/),
  name: z.string().min(1),
  city: z.string().min(1),
  country: z.string().min(1),
  timezone: z.string().min(1),
  _score: z.number().optional(),
});

const contextFlightSchema = z.object({
  _id: z.string().min(1),
  flightNumber: z.string().min(1),
  departureAt: z.string().datetime(),
  arrivalAt: z.string().datetime(),
  departureLocalDate: z.string().regex(LOCAL_DATE_PATTERN),
  arrivalLocalDate: z.string().regex(LOCAL_DATE_PATTERN),
  durationMinutes: z.number().int().positive(),
  operationalStatus: z.enum(["scheduled", "delayed"]),
  origin: airportSchema.omit({_score: true}),
  destination: airportSchema.omit({_score: true}),
  fare: z.object({
    cabinClass: z.enum(["economy", "business", "first"]),
    baseFareMinor: z.number().int().nonnegative(),
    currency: z.literal("USD"),
    remainingSeats: z.number().int().positive(),
  }),
});

const contextEnvelopeSchema = z.object({
  meta: z
    .object({
      resultCount: z.number().int().nonnegative().optional(),
      returnedCount: z.number().int().nonnegative().optional(),
    })
    .passthrough()
    .optional(),
  result: z.array(z.unknown()),
});

export type ContextQueryExecutor = (
  query: string,
  signal?: AbortSignal,
) => Promise<unknown>;

export type ContextFlightSearchInput = {
  originIntent: string;
  destinationIntent: string;
  dateMode: "exact-local-date" | "relative-days";
  departureLocalDate?: string;
  daysFromToday?: number;
  targetDepartureLocalTime: string;
  timeToleranceMinutes: number;
  cabinClass?: CabinClass;
  maximumBaseFareMinor?: number;
  seatPreference?: SeatPosition;
  limit: number;
};

export type ContextFlightSearchResult = {
  source: "sanity-context";
  status: {
    airportResolution: string;
    hardFilters: string;
    matchCount: number;
  };
  resolution: {
    origin: z.infer<typeof airportSchema>[];
    destination: z.infer<typeof airportSchema>[];
  };
  filters: {
    departureLocalDate: string;
    originLocalToday: string;
    targetDepartureLocalTime: string;
    earliestDepartureAt: string;
    latestDepartureAt: string;
    cabinClass: CabinClass | "cheapest-available";
    maximumBaseFareMinor?: number;
    seatPreference?: SeatPosition;
  };
  flights: Array<{
    id: string;
    flightNumber: string;
    route: string;
    departureAt: string;
    arrivalAt: string;
    departureTime: string;
    arrivalTime: string;
    departureLocalDate: string;
    arrivalLocalDate: string;
    durationMinutes: number;
    operationalStatus: "scheduled" | "delayed";
    cabinClass: CabinClass;
    baseFareMinor: number;
    currency: "USD";
    remainingSeats: number;
  }>;
};

type Airport = z.infer<typeof airportSchema>;

export function buildSemanticAirportQuery(intent: string): string {
  const searchIntent = intent.trim().slice(0, 100);
  if (!searchIntent) throw new Error("Airport intent cannot be empty.");
  const semanticIntent = groqString(`${searchIntent} airport`);
  const keywordIntent = groqString(searchIntent);
  return `*[_type == "airport" && active == true]
  | score(
      boost(text::semanticSimilarity(${semanticIntent}), 4),
      boost([iataCode, name, city, country] match text::query(${keywordIntent}), 8)
    )
  [_score > 0]
  | order(_score desc)[0...5]{
      _id, iataCode, name, city, country, timezone, _score
    }`;
}

export function buildHardFlightQuery(options: {
  originIds: string[];
  destinationIds: string[];
  departureLocalDate: string;
  earliestDepartureAt: string;
  latestDepartureAt: string;
  cabinClass?: CabinClass;
  maximumBaseFareMinor?: number;
  limit: number;
}): string {
  if (!options.originIds.length || !options.destinationIds.length) {
    throw new Error("Resolved origin and destination airport IDs are required.");
  }
  const fareConditions = ["remainingSeats > 0", 'currency == "USD"'];
  if (options.cabinClass) {
    fareConditions.push(`cabinClass == ${groqString(options.cabinClass)}`);
  }
  if (options.maximumBaseFareMinor !== undefined) {
    fareConditions.push(`baseFareMinor <= ${options.maximumBaseFareMinor}`);
  }
  const fareFilter = fareConditions.join(" && ");
  const limit = Math.max(1, Math.min(6, Math.trunc(options.limit)));

  return `*[
  _type == "flight" &&
  salesStatus == "open" &&
  operationalStatus in ["scheduled", "delayed"] &&
  departureLocalDate == ${groqString(options.departureLocalDate)} &&
  origin._ref in ${groqStringArray(options.originIds)} &&
  destination._ref in ${groqStringArray(options.destinationIds)} &&
  dateTime(departureAt) >= dateTime(${groqString(options.earliestDepartureAt)}) &&
  dateTime(departureAt) <= dateTime(${groqString(options.latestDepartureAt)}) &&
  count(cabinFares[${fareFilter}]) > 0
]
  | order(math::min(cabinFares[${fareFilter}].baseFareMinor) asc, departureAt asc)
  [0...${limit}]{
    _id,
    flightNumber,
    departureAt,
    arrivalAt,
    departureLocalDate,
    arrivalLocalDate,
    durationMinutes,
    operationalStatus,
    "origin": origin->{_id, iataCode, name, city, country, timezone},
    "destination": destination->{_id, iataCode, name, city, country, timezone},
    "fare": (cabinFares[${fareFilter}] | order(baseFareMinor asc))[0]{
      cabinClass, baseFareMinor, currency, remainingSeats
    }
  }`;
}

export async function searchContextFlights(options: {
  input: ContextFlightSearchInput;
  now: Date;
  queryContext: ContextQueryExecutor;
  signal?: AbortSignal;
}): Promise<ContextFlightSearchResult> {
  const {input, now, queryContext, signal} = options;
  validateSearchInput(input);

  const [originPayload, destinationPayload] = await Promise.all([
    queryContext(buildSemanticAirportQuery(input.originIntent), signal),
    queryContext(buildSemanticAirportQuery(input.destinationIntent), signal),
  ]);
  const originAirports = selectAirportCandidates(
    input.originIntent,
    parseContextResult(originPayload, airportSchema),
  );
  const destinationAirports = selectAirportCandidates(
    input.destinationIntent,
    parseContextResult(destinationPayload, airportSchema),
  );
  if (!originAirports.length || !destinationAirports.length) {
    return emptyResult({input, now, originAirports, destinationAirports});
  }

  const originTimezone = originAirports[0].timezone;
  const originLocalToday = formatInTimeZone(now, originTimezone, "yyyy-MM-dd");
  const departureLocalDate = resolveDepartureLocalDate(input, originLocalToday);
  const {earliestDepartureAt, latestDepartureAt} = departureRange({
    localDate: departureLocalDate,
    localTime: input.targetDepartureLocalTime,
    timezone: originTimezone,
    toleranceMinutes: input.timeToleranceMinutes,
  });
  const hardQuery = buildHardFlightQuery({
    originIds: originAirports.map((airport) => airport._id),
    destinationIds: destinationAirports.map((airport) => airport._id),
    departureLocalDate,
    earliestDepartureAt,
    latestDepartureAt,
    cabinClass: input.cabinClass,
    maximumBaseFareMinor: input.maximumBaseFareMinor,
    limit: input.limit,
  });
  const flightPayload = await queryContext(hardQuery, signal);
  const flights = parseContextResult(flightPayload, contextFlightSchema).map((flight) => ({
    id: flight._id,
    flightNumber: flight.flightNumber,
    route: `${flight.origin.iataCode} → ${flight.destination.iataCode}`,
    departureAt: flight.departureAt,
    arrivalAt: flight.arrivalAt,
    departureTime: formatInTimeZone(flight.departureAt, flight.origin.timezone, "HH:mm"),
    arrivalTime: formatInTimeZone(flight.arrivalAt, flight.destination.timezone, "HH:mm"),
    departureLocalDate: flight.departureLocalDate,
    arrivalLocalDate: flight.arrivalLocalDate,
    durationMinutes: flight.durationMinutes,
    operationalStatus: flight.operationalStatus,
    cabinClass: flight.fare.cabinClass,
    baseFareMinor: flight.fare.baseFareMinor,
    currency: flight.fare.currency,
    remainingSeats: flight.fare.remainingSeats,
  }));

  return {
    source: "sanity-context",
    status: buildSearchStatus({
      originAirports,
      destinationAirports,
      departureLocalDate,
      targetDepartureLocalTime: input.targetDepartureLocalTime,
      cabinClass: input.cabinClass,
      maximumBaseFareMinor: input.maximumBaseFareMinor,
      matchCount: flights.length,
    }),
    resolution: {origin: originAirports, destination: destinationAirports},
    filters: {
      departureLocalDate,
      originLocalToday,
      targetDepartureLocalTime: input.targetDepartureLocalTime,
      earliestDepartureAt,
      latestDepartureAt,
      cabinClass: input.cabinClass ?? "cheapest-available",
      maximumBaseFareMinor: input.maximumBaseFareMinor,
      seatPreference: input.seatPreference,
    },
    flights,
  };
}

function emptyResult(options: {
  input: ContextFlightSearchInput;
  now: Date;
  originAirports: Airport[];
  destinationAirports: Airport[];
}): ContextFlightSearchResult {
  const originTimezone = options.originAirports[0]?.timezone ?? "UTC";
  const originLocalToday = formatInTimeZone(options.now, originTimezone, "yyyy-MM-dd");
  const departureLocalDate = resolveDepartureLocalDate(options.input, originLocalToday);
  const {earliestDepartureAt, latestDepartureAt} = departureRange({
    localDate: departureLocalDate,
    localTime: options.input.targetDepartureLocalTime,
    timezone: originTimezone,
    toleranceMinutes: options.input.timeToleranceMinutes,
  });
  return {
    source: "sanity-context",
    status: buildSearchStatus({
      originAirports: options.originAirports,
      destinationAirports: options.destinationAirports,
      departureLocalDate,
      targetDepartureLocalTime: options.input.targetDepartureLocalTime,
      cabinClass: options.input.cabinClass,
      maximumBaseFareMinor: options.input.maximumBaseFareMinor,
      matchCount: 0,
    }),
    resolution: {origin: options.originAirports, destination: options.destinationAirports},
    filters: {
      departureLocalDate,
      originLocalToday,
      targetDepartureLocalTime: options.input.targetDepartureLocalTime,
      earliestDepartureAt,
      latestDepartureAt,
      cabinClass: options.input.cabinClass ?? "cheapest-available",
      maximumBaseFareMinor: options.input.maximumBaseFareMinor,
      seatPreference: options.input.seatPreference,
    },
    flights: [],
  };
}

function buildSearchStatus(options: {
  originAirports: Airport[];
  destinationAirports: Airport[];
  departureLocalDate: string;
  targetDepartureLocalTime: string;
  cabinClass?: CabinClass;
  maximumBaseFareMinor?: number;
  matchCount: number;
}): ContextFlightSearchResult["status"] {
  const airportLabel = (airports: Airport[], fallback: string) => {
    const airport = airports[0];
    return airport ? `${airport.city} (${airport.iataCode})` : fallback;
  };
  const fareLabel = options.cabinClass
    ? `${options.cabinClass} cabin`
    : "cheapest available cabin";
  const budgetLabel = options.maximumBaseFareMinor === undefined
    ? ""
    : `, up to $${(options.maximumBaseFareMinor / 100).toFixed(2)}`;
  return {
    airportResolution: `${airportLabel(options.originAirports, "Origin unresolved")} → ${airportLabel(options.destinationAirports, "Destination unresolved")}`,
    hardFilters: `${options.departureLocalDate} around ${options.targetDepartureLocalTime}, ${fareLabel}${budgetLabel}`,
    matchCount: options.matchCount,
  };
}

function validateSearchInput(input: ContextFlightSearchInput): void {
  if (!LOCAL_TIME_PATTERN.test(input.targetDepartureLocalTime)) {
    throw new Error("targetDepartureLocalTime must use HH:mm in 24-hour time.");
  }
  if (!Number.isInteger(input.timeToleranceMinutes) || input.timeToleranceMinutes < 15) {
    throw new Error("timeToleranceMinutes must be at least 15 minutes.");
  }
  if (input.dateMode === "exact-local-date") {
    if (!input.departureLocalDate || !isValidLocalDate(input.departureLocalDate)) {
      throw new Error("An exact origin-local departure date is required.");
    }
    return;
  }
  if (!Number.isInteger(input.daysFromToday) || (input.daysFromToday ?? -1) < 0) {
    throw new Error("A non-negative relative day offset is required.");
  }
}

function resolveDepartureLocalDate(
  input: ContextFlightSearchInput,
  originLocalToday: string,
): string {
  if (input.dateMode === "exact-local-date") return input.departureLocalDate as string;
  return addCalendarDays(originLocalToday, input.daysFromToday as number);
}

function departureRange(options: {
  localDate: string;
  localTime: string;
  timezone: string;
  toleranceMinutes: number;
}): {earliestDepartureAt: string; latestDepartureAt: string} {
  const target = fromZonedTime(
    `${options.localDate}T${options.localTime}:00`,
    options.timezone,
  );
  if (Number.isNaN(target.getTime())) throw new Error("The requested local departure time is invalid.");
  const toleranceMs = options.toleranceMinutes * 60_000;
  return {
    earliestDepartureAt: new Date(target.getTime() - toleranceMs).toISOString(),
    latestDepartureAt: new Date(target.getTime() + toleranceMs).toISOString(),
  };
}

function selectAirportCandidates(intent: string, candidates: Airport[]): Airport[] {
  if (!candidates.length) return [];
  const exactIata = intent.trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(exactIata)) {
    const exact = candidates.find((airport) => airport.iataCode === exactIata);
    if (exact) return [exact];
  }
  const first = candidates[0];
  const firstCity = first.city.trim().toLocaleLowerCase("en");
  return candidates
    .filter((airport) => airport.city.trim().toLocaleLowerCase("en") === firstCity)
    .slice(0, 4);
}

function parseContextResult<T>(payload: unknown, itemSchema: z.ZodType<T>): T[] {
  const record = isRecord(payload) ? payload : null;
  const text = Array.isArray(record?.content)
    ? record.content
        .filter(isRecord)
        .filter((item) => item.type === "text" && typeof item.text === "string")
        .map((item) => item.text as string)
        .join("\n")
    : "";
  if (record?.isError === true) {
    throw new Error(`Sanity Context query failed: ${text || "unknown MCP error"}`);
  }
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    throw new Error("Sanity Context returned an unreadable GROQ response.");
  }
  const envelope = contextEnvelopeSchema.safeParse(decoded);
  if (!envelope.success) {
    throw new Error("Sanity Context returned an unexpected GROQ response shape.");
  }
  return z.array(itemSchema).parse(envelope.data.result);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function groqString(value: string): string {
  return JSON.stringify(value);
}

function groqStringArray(values: string[]): string {
  return `[${values.map(groqString).join(", ")}]`;
}

function isValidLocalDate(value: string): boolean {
  if (!LOCAL_DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function addCalendarDays(value: string, days: number): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}
