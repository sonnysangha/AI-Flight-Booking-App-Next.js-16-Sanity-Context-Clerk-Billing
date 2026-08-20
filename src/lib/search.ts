import { buildFlexibleDates, departureMatchesTimeBand, flexibleDateRange } from "@/lib/dates";
import { AppError } from "@/lib/errors";
import type { FlightRecord } from "@/lib/records";
import {
  findNextRouteFlights,
  findRouteFlights,
  findUpcomingFlights,
  getFlightsByIdsWithLiveCapacityDirect,
  getFlightsWithLiveCapacityDirect,
} from "@/lib/sanity/repository";
import type {
  CabinComparisonResult,
  CabinClass,
  FlightOption,
  FlightSearchInput,
  FlightSearchResponse,
  SearchLegResult,
  UpcomingFlightsInput,
  UpcomingFlightsResponse,
} from "@/lib/types";

const UPCOMING_QUERY_WINDOW = 25;

export async function searchItineraries(input: FlightSearchInput): Promise<FlightSearchResponse> {
  const outboundDates = flexibleDateRange(input.departDate);
  const outboundRecordsPromise = findRouteFlights(input, outboundDates);
  const inboundInput = input.tripType === "round-trip" ? reverseSearchInput(input) : null;
  const inboundRecordsPromise = inboundInput
    ? findRouteFlights(inboundInput, flexibleDateRange(inboundInput.departDate))
    : Promise.resolve([]);
  const [outboundRecords, inboundRecords] = await Promise.all([
    outboundRecordsPromise,
    inboundRecordsPromise,
  ]);

  const outboundOptions = filterOptions(
    outboundRecords,
    input,
    input.originIata,
    input.destinationIata,
  );
  const outbound = await buildSearchLeg({
    selectedDate: input.departDate,
    options: outboundOptions,
    input,
  });

  let inbound: SearchLegResult | null = null;
  if (inboundInput) {
    const inboundOptions = filterOptions(
      inboundRecords,
      inboundInput,
      inboundInput.originIata,
      inboundInput.destinationIata,
    );
    inbound = await buildSearchLeg({
      selectedDate: inboundInput.departDate,
      options: inboundOptions,
      input: inboundInput,
    });
  }

  return {
    tripType: input.tripType,
    query: input,
    outbound,
    inbound,
  };
}

/** Compatibility export retained for existing callers during the one-way rollout. */
export const searchRoundTrips = searchItineraries;

export async function listUpcomingFlights(
  input: UpcomingFlightsInput,
  now = new Date(),
): Promise<UpcomingFlightsResponse> {
  const cursor = input.cursor ? decodeUpcomingCursor(input.cursor) : null;
  const records = await findUpcomingFlights({ input, now, cursor });
  const available = records
    .map((record) => toFlightOption(record, input.cabinClass))
    .filter(isFlightOption);
  const flights = available.slice(0, input.limit);
  const hasMoreAvailable = available.length > input.limit;
  const filledQueryWindow = records.length >= UPCOMING_QUERY_WINDOW;
  const hasNextPage = hasMoreAvailable || filledQueryWindow;
  const cursorRecord = hasMoreAvailable
    ? flights.at(-1)
    : filledQueryWindow
      ? records.at(-1)
      : null;
  return {
    flights,
    pageInfo: {
      hasNextPage,
      nextCursor:
        hasNextPage && cursorRecord
          ? encodeUpcomingCursor({ departureAt: cursorRecord.departureAt, id: recordId(cursorRecord) })
          : null,
    },
  };
}

export async function compareCabinFares(
  outboundFlightId: string,
  inboundFlightId: string,
): Promise<CabinComparisonResult> {
  const [outbound, inbound] = await getFlightsWithLiveCapacityDirect([
    outboundFlightId,
    inboundFlightId,
  ]);
  const cabins: CabinClass[] = ["economy", "business", "first"];
  return {
    outboundFlightId,
    inboundFlightId,
    currency: "USD",
    cabins: cabins.map((cabinClass) => {
      const outboundFare = outbound.cabinFares.find((fare) => fare.cabinClass === cabinClass);
      const inboundFare = inbound.cabinFares.find((fare) => fare.cabinClass === cabinClass);
      const available = Boolean(
        outboundFare?.remainingSeats &&
          outboundFare.remainingSeats > 0 &&
          inboundFare?.remainingSeats &&
          inboundFare.remainingSeats > 0,
      );
      return {
        cabinClass,
        outboundBaseFareMinor: outboundFare?.baseFareMinor ?? null,
        inboundBaseFareMinor: inboundFare?.baseFareMinor ?? null,
        totalBaseFareMinor:
          outboundFare && inboundFare
            ? outboundFare.baseFareMinor + inboundFare.baseFareMinor
            : null,
        available,
      };
    }),
  };
}

export async function renderRoundTripOptions(input: {
  cabinClass: CabinClass;
  outboundFlightIds: string[];
  inboundFlightIds: string[];
}): Promise<{
  cabinClass: CabinClass;
  outbound: FlightOption[];
  inbound: FlightOption[];
}> {
  const uniqueIds = [...new Set([...input.outboundFlightIds, ...input.inboundFlightIds])].slice(0, 12);
  const records = await getFlightsByIdsWithLiveCapacityDirect(uniqueIds);
  const byId = new Map(records.map((record) => [record._id, record]));
  const convert = (id: string) => {
    const record = byId.get(id);
    return record ? toFlightOption(record, input.cabinClass) : null;
  };
  return {
    cabinClass: input.cabinClass,
    outbound: input.outboundFlightIds.map(convert).filter(isFlightOption),
    inbound: input.inboundFlightIds.map(convert).filter(isFlightOption),
  };
}

export function toFlightOption(record: FlightRecord, cabinClass: CabinClass): FlightOption | null {
  const fare = record.cabinFares.find((item) => item.cabinClass === cabinClass);
  if (
    !fare ||
    fare.currency !== "USD" ||
    fare.remainingSeats <= 0 ||
    record.salesStatus !== "open" ||
    (record.operationalStatus !== "scheduled" && record.operationalStatus !== "delayed")
  ) {
    return null;
  }
  return {
    id: record._id,
    revision: record._rev,
    flightNumber: record.flightNumber,
    origin: record.origin,
    destination: record.destination,
    departureAt: record.departureAt,
    arrivalAt: record.arrivalAt,
    departureLocalDate: record.departureLocalDate,
    arrivalLocalDate: record.arrivalLocalDate,
    departureLocalTime: record.departureLocalTime,
    arrivalLocalTime: record.arrivalLocalTime,
    durationMinutes: record.durationMinutes,
    operationalStatus: record.operationalStatus,
    aircraftName: record.aircraftName,
    cabinClass,
    currency: "USD",
    baseFareMinor: fare.baseFareMinor,
    remainingSeats: fare.remainingSeats,
    cabinFares: record.cabinFares,
  };
}

async function buildSearchLeg(options: {
  selectedDate: string;
  options: FlightOption[];
  input: FlightSearchInput;
}): Promise<SearchLegResult> {
  const exactFlights = options.options.filter(
    (flight) => flight.departureLocalDate === options.selectedDate,
  );
  let nextAvailable: SearchLegResult["nextAvailable"] = null;
  if (exactFlights.length === 0) {
    let laterOptions = options.options.filter(
      (flight) => flight.departureLocalDate > options.selectedDate,
    );
    if (laterOptions.length === 0) {
      const laterRecords = await findNextRouteFlights(options.input, options.selectedDate);
      laterOptions = filterOptions(
        laterRecords,
        options.input,
        options.input.originIata,
        options.input.destinationIata,
      );
    }
    const nextDate = laterOptions[0]?.departureLocalDate;
    if (nextDate) {
      nextAvailable = {
        requestedDate: options.selectedDate,
        date: nextDate,
        flights: laterOptions.filter((flight) => flight.departureLocalDate === nextDate),
      };
    }
  }
  return {
    selectedDate: options.selectedDate,
    flexibleDates: buildFlexibleDates(options.selectedDate, options.options),
    flights: exactFlights,
    nextAvailable,
  };
}

function reverseSearchInput(input: Extract<FlightSearchInput, { tripType: "round-trip" }>) {
  return {
    ...input,
    originIata: input.destinationIata,
    destinationIata: input.originIata,
    departDate: input.returnDate,
    returnDate: input.departDate,
  } satisfies FlightSearchInput;
}

function encodeUpcomingCursor(value: { departureAt: string; id: string }): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

function decodeUpcomingCursor(value: string): { departureAt: string; id: string } {
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("shape");
    const cursor = parsed as Record<string, unknown>;
    if (
      typeof cursor.departureAt !== "string" ||
      !Number.isFinite(new Date(cursor.departureAt).getTime()) ||
      typeof cursor.id !== "string" ||
      cursor.id.length < 1 ||
      cursor.id.length > 200
    ) {
      throw new Error("values");
    }
    return { departureAt: cursor.departureAt, id: cursor.id };
  } catch {
    throw new AppError("BAD_REQUEST", "The upcoming-flights cursor is invalid.", 400);
  }
}

function recordId(value: FlightOption | FlightRecord): string {
  return "_id" in value ? value._id : value.id;
}

function filterOptions(
  records: FlightRecord[],
  input: FlightSearchInput,
  originIata: string,
  destinationIata: string,
): FlightOption[] {
  return records
    .filter(
      (record) =>
        record.origin.iata === originIata && record.destination.iata === destinationIata,
    )
    .map((record) => toFlightOption(record, input.cabinClass))
    .filter(isFlightOption)
    .filter((flight) =>
      departureMatchesTimeBand(
        flight.departureAt,
        flight.origin.timezone,
        input.preferredTime,
      ),
    )
    .filter((flight) => !input.maxBudgetMinor || flight.baseFareMinor <= input.maxBudgetMinor)
    .sort((left, right) => left.departureAt.localeCompare(right.departureAt));
}

function isFlightOption(value: FlightOption | null): value is FlightOption {
  return value !== null;
}

export async function requireFlightOption(id: string, cabinClass: CabinClass) {
  const [flight] = await getFlightsWithLiveCapacityDirect([id, id]);
  const option = toFlightOption(flight, cabinClass);
  if (!option) {
    throw new AppError(
      "NOT_FOUND",
      `Flight ${id} is not currently selling ${cabinClass} class.`,
      404,
    );
  }
  return option;
}
