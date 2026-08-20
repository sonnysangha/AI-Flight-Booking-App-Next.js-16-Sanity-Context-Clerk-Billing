import { addCalendarDays, buildFlexibleDates } from "@/lib/dates";
import { DEMO_AIRPORTS, demoAirport } from "@/lib/airport-catalog";
import {
  buildCabinSections,
  buildFixedAircraftLayout,
  seatAriaLabel,
  seatFeeMinor,
} from "@/lib/seat-layout";
import type {
  CabinClass,
  FlightOption,
  FlightSearchInput,
  FlightSearchResponse,
  SeatMapResponse,
  SeatView,
} from "@/lib/types";

export const AIRPORTS = DEMO_AIRPORTS;

const CABIN_BASE: Record<CabinClass, number> = {
  economy: 49_900,
  business: 139_900,
  first: 249_900,
};
const CABIN_CAPACITY: Record<CabinClass, number> = {
  economy: 108,
  business: 20,
  first: 8,
};

function airport(iata: string) {
  return demoAirport(iata) ?? DEMO_AIRPORTS[0]!;
}
function isoAt(date: string, hour: number) {
  return new Date(
    `${date}T${String(hour).padStart(2, "0")}:00:00.000Z`,
  ).toISOString();
}

function demoFlight(
  input: FlightSearchInput,
  direction: "outbound" | "inbound",
  index: number,
  date: string,
): FlightOption {
  const outbound = direction === "outbound";
  const origin = airport(outbound ? input.originIata : input.destinationIata);
  const destination = airport(
    outbound ? input.destinationIata : input.originIata,
  );
  const departureHour = [4, 9, 15][index];
  const multiplier = [1, 1.13, 0.92][index];
  const dayBoost = Number(date.slice(-2)) % 5;
  const cabinFares = (["economy", "business", "first"] as CabinClass[]).map(
    (cabinClass) => ({
      cabinClass,
      currency: "USD" as const,
      baseFareMinor: Math.round(
        (CABIN_BASE[cabinClass] + dayBoost * 1_700) * multiplier,
      ),
      remainingSeats: CABIN_CAPACITY[cabinClass] - index * 3 - dayBoost,
    }),
  );
  const fare = cabinFares.find((item) => item.cabinClass === input.cabinClass)!;
  const departureAt = isoAt(date, departureHour);
  const arrivalAt = new Date(
    new Date(departureAt).getTime() + (7 * 60 + 20 + index * 18) * 60_000,
  ).toISOString();
  return {
    id: `demo-${direction}-${date}-${index}`,
    revision: "demo-rev",
    flightNumber: `AD ${outbound ? 20 : 30}${index + 1}`,
    origin,
    destination,
    departureAt,
    arrivalAt,
    departureLocalDate: date,
    arrivalLocalDate: date,
    durationMinutes: 440 + index * 18,
    operationalStatus: index === 1 ? "delayed" : "scheduled",
    aircraftName: "AeroDesk A350 Demo",
    cabinClass: input.cabinClass,
    currency: "USD",
    baseFareMinor: fare.baseFareMinor,
    remainingSeats: fare.remainingSeats,
    cabinFares,
  };
}

export function buildDemoSearch(
  input: FlightSearchInput,
): FlightSearchResponse {
  const outboundPool = Array.from({ length: 7 }, (_, day) =>
    Array.from({ length: day % 3 === 0 ? 3 : 2 }, (_, index) =>
      demoFlight(
        input,
        "outbound",
        index,
        addCalendarDays(input.departDate, day - 3),
      ),
    ),
  ).flat();
  const outbound = {
    selectedDate: input.departDate,
    flexibleDates: buildFlexibleDates(input.departDate, outboundPool),
    flights: outboundPool.filter(
      (flight) => flight.departureLocalDate === input.departDate,
    ),
    nextAvailable: null,
  };
  if (input.tripType === "one-way") {
    return { tripType: input.tripType, query: input, outbound, inbound: null };
  }
  const inboundPool = Array.from({ length: 7 }, (_, day) =>
    Array.from({ length: day % 2 === 0 ? 3 : 2 }, (_, index) =>
      demoFlight(
        input,
        "inbound",
        index,
        addCalendarDays(input.returnDate, day - 3),
      ),
    ),
  ).flat();
  return {
    tripType: input.tripType,
    query: input,
    outbound,
    inbound: {
      selectedDate: input.returnDate,
      flexibleDates: buildFlexibleDates(input.returnDate, inboundPool),
      flights: inboundPool.filter(
        (flight) => flight.departureLocalDate === input.returnDate,
      ),
      nextAvailable: null,
    },
  };
}

export function buildDemoSeatMap(
  flight: FlightOption,
  selectedCabin: CabinClass,
): SeatMapResponse {
  const seats: SeatView[] = buildFixedAircraftLayout().map((seat, index) => {
    const unavailable = index % 11 === 2 || index % 17 === 5;
    const blocked = Boolean(seat.blocked);
    const fee = seatFeeMinor(seat);
    const view: SeatView = {
      ...seat,
      availability: blocked ? "blocked" : unavailable ? "booked" : "available",
      available: !blocked && !unavailable,
      selectable: seat.cabinClass === selectedCabin && !blocked && !unavailable,
      seatFeeMinor: fee,
      ariaLabel: "",
    };
    return { ...view, ariaLabel: seatAriaLabel(view) };
  });
  return {
    flight: {
      id: flight.id,
      flightNumber: flight.flightNumber,
      origin: flight.origin,
      destination: flight.destination,
      departureAt: flight.departureAt,
      arrivalAt: flight.arrivalAt,
      aircraftName: flight.aircraftName,
    },
    cabinClass: selectedCabin,
    cabinOrder: ["first", "business", "economy"],
    cabins: buildCabinSections({
      seats,
      selectedCabin,
      startingFares: Object.fromEntries(
        flight.cabinFares.map((fare) => [fare.cabinClass, fare.baseFareMinor]),
      ),
    }),
    generatedAt: new Date().toISOString(),
  };
}
