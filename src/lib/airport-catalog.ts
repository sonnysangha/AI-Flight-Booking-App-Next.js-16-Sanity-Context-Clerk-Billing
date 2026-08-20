import type { AirportSummary } from "@/lib/types";

/** Browser-safe demo catalog shared by the client fallback and server fallback. */
export const AIRPORT_CATALOG = {
  DXB: {
    id: "airport.dxb",
    iata: "DXB",
    name: "Dubai International Airport",
    city: "Dubai",
    country: "United Arab Emirates",
    timezone: "Asia/Dubai",
  },
  LHR: {
    id: "airport.lhr",
    iata: "LHR",
    name: "Heathrow Airport",
    city: "London",
    country: "United Kingdom",
    timezone: "Europe/London",
  },
  CDG: {
    id: "airport.cdg",
    iata: "CDG",
    name: "Charles de Gaulle Airport",
    city: "Paris",
    country: "France",
    timezone: "Europe/Paris",
  },
  JFK: {
    id: "airport.jfk",
    iata: "JFK",
    name: "John F. Kennedy International Airport",
    city: "New York",
    country: "United States",
    timezone: "America/New_York",
  },
  SIN: {
    id: "airport.sin",
    iata: "SIN",
    name: "Singapore Changi Airport",
    city: "Singapore",
    country: "Singapore",
    timezone: "Asia/Singapore",
  },
} as const satisfies Record<string, AirportSummary>;

export const DEMO_AIRPORTS: AirportSummary[] = Object.values(AIRPORT_CATALOG);

export function demoAirport(iata: string): AirportSummary | undefined {
  return AIRPORT_CATALOG[iata as keyof typeof AIRPORT_CATALOG];
}
