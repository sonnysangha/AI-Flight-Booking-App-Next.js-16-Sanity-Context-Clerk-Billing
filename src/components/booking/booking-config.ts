import type {
  ApiErrorBody,
  CabinClass,
  FlightOption,
  FlightSearchResponse,
  SearchLegResult,
  TripType,
} from "@/lib/types";

export type ResultLeg = "outbound" | "inbound";
export type JourneyStage = "search" | "seats" | "review" | "confirmed";
export type DataMode = "live" | "sample";

export const CABIN_ORDER: CabinClass[] = ["first", "business", "economy"];

export const cabinCopy: Record<
  CabinClass,
  { label: string; description: string; seats: string }
> = {
  economy: {
    label: "Economy",
    description: "Carry-on and meal service",
    seats: "3–3 seating",
  },
  business: {
    label: "Business",
    description: "Priority services and lie-flat seating",
    seats: "2–2 seating",
  },
  first: {
    label: "First Class",
    description: "Private suite and dining",
    seats: "1–2–1 seating",
  },
};

export const money = (minor: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(minor / 100);

export const cabinLabel = (cabin: CabinClass) => cabinCopy[cabin].label;

export const formatDate = (
  value: string,
  options?: Intl.DateTimeFormatOptions,
) =>
  new Intl.DateTimeFormat(
    "en-US",
    options ?? { weekday: "short", month: "short", day: "numeric" },
  ).format(new Date(`${value}T12:00:00Z`));

export const formatTime = (iso: string, timezone: string) =>
  new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(iso));

export const formatDuration = (minutes: number) =>
  `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

export const futureDate = (days: number) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export const apiMessage = async (response: Response) => {
  try {
    const body = (await response.json()) as ApiErrorBody;
    return body.error?.message || "Something went off course.";
  } catch {
    return "Something went off course.";
  }
};

export const scrollToId = (id: string) =>
  window.requestAnimationFrame(() =>
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    }),
  );

export const itineraryLegs = (tripType: TripType): ResultLeg[] =>
  tripType === "one-way" ? ["outbound"] : ["outbound", "inbound"];

export const tripTypeLabel = (tripType: TripType) =>
  tripType === "one-way" ? "One way" : "Round trip";

export const repriceFlight = (
  flight: FlightOption | null,
  cabinClass: CabinClass,
) => {
  if (!flight) return null;
  const fare = flight.cabinFares.find((item) => item.cabinClass === cabinClass);
  return {
    ...flight,
    cabinClass,
    baseFareMinor: fare?.baseFareMinor ?? 0,
    remainingSeats: fare?.remainingSeats ?? 0,
  };
};

const repriceLeg = (
  leg: SearchLegResult,
  cabinClass: CabinClass,
): SearchLegResult => ({
  ...leg,
  flights: leg.flights.map((flight) => repriceFlight(flight, cabinClass)!),
  nextAvailable: leg.nextAvailable
    ? {
        ...leg.nextAvailable,
        flights: leg.nextAvailable.flights.map((flight) =>
          repriceFlight(flight, cabinClass)!,
        ),
      }
    : null,
});

export const repriceSearchResponse = (
  response: FlightSearchResponse,
  cabinClass: CabinClass,
): FlightSearchResponse =>
  ({
    ...response,
    query: { ...response.query, cabinClass },
    outbound: repriceLeg(response.outbound, cabinClass),
    inbound: response.inbound ? repriceLeg(response.inbound, cabinClass) : null,
  }) as FlightSearchResponse;

export const flightDurationMinutes = (flight: FlightOption) =>
  flight.durationMinutes > 0
    ? flight.durationMinutes
    : Math.max(
        0,
        Math.round(
          (new Date(flight.arrivalAt).getTime() -
            new Date(flight.departureAt).getTime()) /
            60_000,
        ),
      );
