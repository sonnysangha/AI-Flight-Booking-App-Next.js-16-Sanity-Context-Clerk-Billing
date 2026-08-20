import type {
  ConfirmDemoBookingResult,
  FlightSearchInput,
  FlightSearchResponse,
  HoldItineraryInput,
  HoldItineraryResult,
  SeatMapResponse,
} from "@/lib/types";
import { apiMessage } from "./booking-config";

export async function fetchFlightSearch(input: FlightSearchInput) {
  const response = await fetch("/api/flights/search", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(await apiMessage(response));
  return (await response.json()) as FlightSearchResponse;
}

export async function fetchSeatMap(flightId: string, cabinClass: string) {
  const response = await fetch(
    `/api/seats?flightId=${encodeURIComponent(flightId)}&cabinClass=${encodeURIComponent(cabinClass)}`,
  );
  if (!response.ok) throw new Error(await apiMessage(response));
  return (await response.json()) as SeatMapResponse;
}

export async function holdItinerary(input: HoldItineraryInput) {
  const response = await fetch("/api/bookings/hold", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(await apiMessage(response));
  return (await response.json()) as HoldItineraryResult;
}

export async function confirmItinerary(input: {
  bookingId: string;
  passenger: { fullName: string };
  paymentScenario: "success" | "decline";
}) {
  const response = await fetch("/api/bookings/confirm", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(await apiMessage(response));
  return (await response.json()) as ConfirmDemoBookingResult;
}
