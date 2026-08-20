import "server-only";

import { demoFlightById, demoFlightsForSearch } from "@/lib/demo-data";
import { AppError } from "@/lib/errors";
import { overlayLiveRemainingSeats } from "@/lib/inventory";
import type {
  BookingRecord,
  FarePolicyRecord,
  FlightRecord,
  SeatStateRecord,
  TicketRecord,
} from "@/lib/records";
import { PRO_SEAT_DISCOUNT_RATE } from "@/lib/pricing";
import {
  buildFixedAircraftLayout,
  DEMO_SEAT_FEE_RULES,
} from "@/lib/seat-layout";
import { catalogClient, directReadClient, hasSanityReadCredentials } from "@/lib/sanity/client";
import {
  FARE_POLICY_QUERY,
  FLIGHTS_BY_ROUTE_AND_DATES_QUERY,
  NEXT_FLIGHTS_BY_ROUTE_QUERY,
  SEAT_CLAIMS_BY_FLIGHTS_QUERY,
  UPCOMING_FLIGHTS_QUERY,
  USER_TRIPS_QUERY,
} from "@/lib/sanity/queries";
import type {
  AirportSummary,
  FlightSearchInput,
  UpcomingFlightsInput,
} from "@/lib/types";

export async function findRouteFlights(
  input: FlightSearchInput,
  dates: string[],
): Promise<FlightRecord[]> {
  if (!hasSanityReadCredentials()) {
    return overlayLiveRemainingSeats(demoFlightsForSearch(input), [], new Date());
  }

  try {
    const records = await catalogClient.fetch<FlightRecord[]>(
      FLIGHTS_BY_ROUTE_AND_DATES_QUERY,
      {
        originIata: input.originIata,
        destinationIata: input.destinationIata,
        cabinClass: input.cabinClass,
        dates,
      },
      { tag: "flight-search" },
    );
    return addLiveRemainingSeats(records.map(normalizeFlightRecord));
  } catch (error) {
    if (process.env.SANITY_DEMO_FALLBACK === "false") throw error;
    console.warn("Sanity catalog read failed; using deterministic demo data", error);
    return overlayLiveRemainingSeats(demoFlightsForSearch(input), [], new Date());
  }
}

export async function findNextRouteFlights(
  input: FlightSearchInput,
  afterDate: string,
): Promise<FlightRecord[]> {
  if (!hasSanityReadCredentials()) {
    return [];
  }

  const records = await catalogClient.fetch<FlightRecord[]>(
    NEXT_FLIGHTS_BY_ROUTE_QUERY,
    {
      originIata: input.originIata,
      destinationIata: input.destinationIata,
      cabinClass: input.cabinClass,
      afterDate,
    },
    { tag: "flight-search-next-available" },
  );
  return addLiveRemainingSeats(records.map(normalizeFlightRecord));
}

export async function findUpcomingFlights(options: {
  input: UpcomingFlightsInput;
  now: Date;
  cursor: { departureAt: string; id: string } | null;
}): Promise<FlightRecord[]> {
  if (!hasSanityReadCredentials()) return [];
  const records = await catalogClient.fetch<FlightRecord[]>(
    UPCOMING_FLIGHTS_QUERY,
    {
      now: options.now.toISOString(),
      originIata: options.input.originIata ?? null,
      destinationIata: options.input.destinationIata ?? null,
      cabinClass: options.input.cabinClass,
      cursorDepartureAt: options.cursor?.departureAt ?? null,
      cursorId: options.cursor?.id ?? null,
    },
    { tag: "upcoming-flights" },
  );
  return addLiveRemainingSeats(records.map(normalizeFlightRecord), options.now);
}

export async function getFlightDirect(id: string): Promise<FlightRecord | null> {
  if (!hasSanityReadCredentials()) return demoFlightById(id);
  const flight = await directReadClient.getDocument<RawFlightRecord>(id);
  return flight ? (await hydrateFlightRecords([flight]))[0] : null;
}

export async function getFlightsDirect(ids: [string, string]): Promise<[FlightRecord, FlightRecord]> {
  const flights = await getFlightsDirectByIds(ids);
  return [flights[0], flights[1]];
}

export async function getFlightsDirectByIds(ids: string[]): Promise<FlightRecord[]> {
  if (ids.length === 0) return [];
  if (!hasSanityReadCredentials()) {
    const flights = ids.map((id) => demoFlightById(id));
    if (flights.some((flight) => !flight)) {
      throw new AppError("NOT_FOUND", "One or more selected flights no longer exist.", 404);
    }
    return flights.filter(isFlightRecord);
  }
  const flights = await directReadClient.getDocuments<RawFlightRecord>(ids);
  if (flights.some((flight) => !flight)) {
    throw new AppError("NOT_FOUND", "One or more selected flights no longer exist.", 404);
  }
  return hydrateFlightRecords(
    flights.filter((flight): flight is NonNullable<typeof flight> => flight !== null),
  );
}

export async function getSeatClaimsForFlightDirect(flightId: string): Promise<SeatStateRecord[]> {
  return getSeatClaimsForFlightsDirect([flightId]);
}

export async function getSeatClaimsForFlightsDirect(
  flightIds: string[],
): Promise<SeatStateRecord[]> {
  if (!hasSanityReadCredentials() || flightIds.length === 0) return [];
  const uniqueIds = [...new Set(flightIds)];
  const chunks: string[][] = [];
  for (let index = 0; index < uniqueIds.length; index += 100) {
    chunks.push(uniqueIds.slice(index, index + 100));
  }
  const claims = await Promise.all(
    chunks.map((chunk) =>
      directReadClient.fetch<SeatStateRecord[]>(SEAT_CLAIMS_BY_FLIGHTS_QUERY, {
        flightIds: chunk,
      }),
    ),
  );
  return claims.flat();
}

export async function getSeatStatePairDirect(
  ids: [string, string],
): Promise<[SeatStateRecord | null, SeatStateRecord | null]> {
  const results = await getSeatStatesDirect(ids);
  return [results[0], results[1]];
}

export async function getSeatStatesDirect(ids: string[]): Promise<Array<SeatStateRecord | null>> {
  if (!hasSanityReadCredentials()) return ids.map(() => null);
  return directReadClient.getDocuments<SeatStateRecord>(ids);
}

export async function getFlightsWithLiveCapacityDirect(
  ids: [string, string],
  now = new Date(),
): Promise<[FlightRecord, FlightRecord]> {
  const live = await getFlightsByIdsWithLiveCapacityDirect(ids, now);
  return [live[0], live[1]];
}

export async function getFlightsByIdsWithLiveCapacityDirect(
  ids: string[],
  now = new Date(),
): Promise<FlightRecord[]> {
  if (ids.length === 0) return [];
  let flights: FlightRecord[];
  if (!hasSanityReadCredentials()) {
    flights = ids.map((id) => demoFlightById(id)).filter(isFlightRecord);
  } else {
    const records = await directReadClient.getDocuments<RawFlightRecord>(ids);
    if (records.some((record) => !record)) {
      throw new AppError("NOT_FOUND", "One or more selected flights no longer exist.", 404);
    }
    flights = await hydrateFlightRecords(
      records.filter((record): record is NonNullable<typeof record> => record !== null),
    );
  }
  if (flights.length !== ids.length) {
    throw new AppError("NOT_FOUND", "One or more selected flights no longer exist.", 404);
  }
  const claims = await getSeatClaimsForFlightsDirect(ids);
  return overlayLiveRemainingSeats(flights, claims, now);
}

export async function getBookingDirect(id: string): Promise<BookingRecord | null> {
  if (!hasSanityReadCredentials()) return null;
  return (await directReadClient.getDocument<BookingRecord>(id)) ?? null;
}

export async function getTicketDirect(id: string): Promise<TicketRecord | null> {
  if (!hasSanityReadCredentials()) return null;
  return (await directReadClient.getDocument<TicketRecord>(id)) ?? null;
}

export async function getFarePolicy(id?: string): Promise<FarePolicyRecord> {
  if (!hasSanityReadCredentials()) return demoFarePolicy();
  const policy = id
    ? await directReadClient.getDocument<FarePolicyRecord>(id)
    : await directReadClient.fetch<FarePolicyRecord | null>(FARE_POLICY_QUERY);
  if (!policy) {
    if (!id && process.env.SANITY_DEMO_FALLBACK !== "false") return demoFarePolicy();
    throw new AppError(
      "CONFIGURATION_REQUIRED",
      "The flight's fare policy is missing from Sanity.",
      503,
    );
  }
  if (policy.currency !== "USD") {
    throw new AppError(
      "CONFIGURATION_REQUIRED",
      "This demo currently supports USD fare policies only.",
      503,
    );
  }
  return {
    ...policy,
    revision: policy.revision || policy._rev,
    proSeatDiscountRate:
      typeof policy.proSeatDiscountRate === "number"
        ? policy.proSeatDiscountRate
        : (policy.proSeatDiscountPercent ?? 20) / 100,
    seatFeeRules: Array.isArray(policy.seatFeeRules) ? policy.seatFeeRules : [],
  };
}

export async function findTripsForUser(userId: string): Promise<TicketRecord[]> {
  if (!hasSanityReadCredentials()) return [];
  return directReadClient.fetch<TicketRecord[]>(USER_TRIPS_QUERY, { userId });
}

function demoFarePolicy(): FarePolicyRecord {
  return {
    _id: "farePolicy.default",
    _rev: "demo-fare-policy-v1",
    _type: "farePolicy",
    currency: "USD",
    proSeatDiscountRate: PRO_SEAT_DISCOUNT_RATE,
    proSeatDiscountPercent: 20,
    revision: "demo-seat-fees-v1",
    seatFeeRules: DEMO_SEAT_FEE_RULES,
  };
}

async function addLiveRemainingSeats(
  flights: FlightRecord[],
  now = new Date(),
): Promise<FlightRecord[]> {
  const claims = await getSeatClaimsForFlightsDirect(flights.map((flight) => flight._id));
  return overlayLiveRemainingSeats(flights, claims, now);
}

function normalizeFlightRecord(record: FlightRecord): FlightRecord {
  return {
    ...record,
    aircraftName: record.aircraftName || "A350 Horizon",
    durationMinutes:
      record.durationMinutes ??
      Math.max(
        0,
        Math.round(
          (new Date(record.arrivalAt).getTime() - new Date(record.departureAt).getTime()) / 60_000,
        ),
      ),
    inventoryRevision: record.inventoryRevision || record.aircraftRevision || record._rev,
    farePolicyId: record.farePolicyId || "fare-policy.demo-v1",
    cabinFares: Array.isArray(record.cabinFares) ? record.cabinFares : [],
    seatLayoutSnapshot:
      Array.isArray(record.seatLayoutSnapshot) && record.seatLayoutSnapshot.length
        ? record.seatLayoutSnapshot
        : buildFixedAircraftLayout(),
  };
}

type SanityReference = { _type: "reference"; _ref: string };

type RawFlightRecord = Omit<
  FlightRecord,
  | "origin"
  | "destination"
  | "aircraftName"
  | "aircraftRevision"
  | "durationMinutes"
  | "inventoryRevision"
  | "farePolicyId"
> & {
  origin: AirportSummary | SanityReference;
  destination: AirportSummary | SanityReference;
  aircraft?: SanityReference;
  aircraftName?: string;
  aircraftRevision?: string;
  durationMinutes?: number;
  inventoryRevision?: string;
  farePolicy?: SanityReference;
  farePolicyId?: string;
};

type AirportDocument = {
  _id: string;
  iataCode: string;
  name: string;
  city: string;
  country: string;
  timezone: string;
};

type AircraftDocument = { _id: string; _rev: string; name?: string; aircraftModel?: string };

async function hydrateFlightRecords(records: RawFlightRecord[]): Promise<FlightRecord[]> {
  const airportIds = [
    ...new Set(
      records.flatMap((record) =>
        [record.origin, record.destination]
          .filter((airport): airport is SanityReference => "_ref" in airport)
          .map((airport) => airport._ref),
      ),
    ),
  ];
  const aircraftIds = [
    ...new Set(records.flatMap((record) => (record.aircraft?._ref ? [record.aircraft._ref] : []))),
  ];
  const [airports, aircraft] = await Promise.all([
    airportIds.length
      ? directReadClient.getDocuments<AirportDocument>(airportIds)
      : Promise.resolve([]),
    aircraftIds.length
      ? directReadClient.getDocuments<AircraftDocument>(aircraftIds)
      : Promise.resolve([]),
  ]);
  const airportById = new Map(airports.filter(Boolean).map((item) => [item!._id, item!]));
  const aircraftById = new Map(aircraft.filter(Boolean).map((item) => [item!._id, item!]));

  return records.map((record) => {
    const origin = hydrateAirport(record.origin, airportById);
    const destination = hydrateAirport(record.destination, airportById);
    const aircraftDocument = record.aircraft?._ref
      ? aircraftById.get(record.aircraft._ref)
      : undefined;
    return normalizeFlightRecord({
      ...record,
      origin,
      destination,
      aircraftName:
        record.aircraftName ||
        aircraftDocument?.name ||
        aircraftDocument?.aircraftModel ||
        "A350 Horizon",
      aircraftRevision: record.aircraftRevision || aircraftDocument?._rev,
      durationMinutes: record.durationMinutes as number,
      inventoryRevision:
        record.inventoryRevision || record.aircraftRevision || aircraftDocument?._rev || record._rev,
      farePolicyId: record.farePolicyId || record.farePolicy?._ref || "fare-policy.demo-v1",
    });
  });
}

function hydrateAirport(
  value: AirportSummary | SanityReference,
  airportById: Map<string, AirportDocument>,
): AirportSummary {
  if ("iata" in value) return value;
  const airport = airportById.get(value._ref);
  if (!airport) {
    throw new AppError("NOT_FOUND", "A flight references an airport that no longer exists.", 404);
  }
  return {
    id: airport._id,
    iata: airport.iataCode,
    name: airport.name,
    city: airport.city,
    country: airport.country,
    timezone: airport.timezone,
  };
}

function isFlightRecord(value: FlightRecord | null): value is FlightRecord {
  return value !== null;
}
