import { addMinutes } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

import { AIRPORT_CATALOG, DEMO_AIRPORTS } from "@/lib/airport-catalog";
import { flexibleDateRange } from "@/lib/dates";
import type { FlightRecord } from "@/lib/records";
import { buildFixedAircraftLayout } from "@/lib/seat-layout";
import type { FlightSearchInput } from "@/lib/types";

const ROUTE_MINUTES: Record<string, number> = {
  "DXB-LHR": 465,
  "LHR-DXB": 420,
  "DXB-JFK": 840,
  "JFK-DXB": 765,
  "DXB-SIN": 450,
  "SIN-DXB": 435,
  "LHR-JFK": 480,
  "JFK-LHR": 420,
  "LHR-CDG": 80,
  "CDG-LHR": 80,
};

export function demoFlightsForSearch(input: FlightSearchInput): FlightRecord[] {
  const dates = new Set([
    ...flexibleDateRange(input.departDate),
    ...(input.tripType === "round-trip" ? flexibleDateRange(input.returnDate) : []),
  ]);
  return [...dates].flatMap((date) => [
    ...buildDemoDay(input.originIata, input.destinationIata, date),
    ...buildDemoDay(input.destinationIata, input.originIata, date),
  ]);
}

export function demoFlightById(id: string): FlightRecord | null {
  const match = /^demoFlight\.([A-Z]{3})\.([A-Z]{3})\.(\d{4}-\d{2}-\d{2})\.(\d)$/.exec(id);
  if (!match) return null;
  return buildDemoDay(match[1], match[2], match[3])[Number(match[4])] ?? null;
}

function buildDemoDay(originIata: string, destinationIata: string, date: string): FlightRecord[] {
  const origin = AIRPORT_CATALOG[originIata as keyof typeof AIRPORT_CATALOG];
  const destination = AIRPORT_CATALOG[destinationIata as keyof typeof AIRPORT_CATALOG];
  if (!origin || !destination || originIata === destinationIata) return [];
  const routeKey = `${originIata}-${destinationIata}`;
  const durationMinutes = ROUTE_MINUTES[routeKey] ?? 420;
  const departureHours = [7, 13, 21];
  const routeNumber = routeKey
    .split("")
    .reduce((total, character) => total + character.charCodeAt(0), 0);

  return departureHours.map((hour, index) => {
    const departureAt = fromZonedTime(
      `${date}T${String(hour).padStart(2, "0")}:${index === 1 ? "35" : "10"}:00`,
      origin.timezone,
    );
    const arrivalAt = addMinutes(departureAt, durationMinutes);
    const fareBump = index * 4_500 + (routeNumber % 7) * 500;
    return {
      _id: `demoFlight.${originIata}.${destinationIata}.${date}.${index}`,
      _rev: `demo-rev-${originIata}-${destinationIata}-${date}-${index}`,
      _type: "flight" as const,
      flightNumber: `SKY ${200 + (routeNumber % 500) + index}`,
      origin,
      destination,
      departureAt: departureAt.toISOString(),
      arrivalAt: arrivalAt.toISOString(),
      departureLocalDate: date,
      arrivalLocalDate: formatInTimeZone(arrivalAt, destination.timezone, "yyyy-MM-dd"),
      departureLocalTime: formatInTimeZone(departureAt, origin.timezone, "HH:mm"),
      arrivalLocalTime: formatInTimeZone(arrivalAt, destination.timezone, "HH:mm"),
      durationMinutes,
      salesStatus: "open" as const,
      operationalStatus: index === 2 ? ("delayed" as const) : ("scheduled" as const),
      aircraftName: "A350 Horizon",
      aircraftRevision: "fixed-demo-layout-v1",
      inventoryRevision: "fixed-demo-layout-v1",
      farePolicyId: "fare-policy.demo-v1",
      cabinFares: [
        {
          cabinClass: "first" as const,
          currency: "USD" as const,
          baseFareMinor: 239_900 + fareBump,
          remainingSeats: Math.max(2, 7 - index),
        },
        {
          cabinClass: "business" as const,
          currency: "USD" as const,
          baseFareMinor: 109_900 + fareBump,
          remainingSeats: 14 - index * 2,
        },
        {
          cabinClass: "economy" as const,
          currency: "USD" as const,
          baseFareMinor: 32_900 + fareBump,
          remainingSeats: 84 - index * 7,
        },
      ],
      seatLayoutSnapshot: buildFixedAircraftLayout(),
    };
  });
}

export { DEMO_AIRPORTS };
