"use client";

import type { CabinClass, FlightOption, SearchLegResult } from "@/lib/types";
import { ArrowIcon, CheckIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  cabinLabel,
  flightDurationMinutes,
  formatDate,
  formatDuration,
  formatTime,
  money,
} from "./booking-config";

export type FlightCardProps = {
  flight: FlightOption;
  selected?: boolean;
  onSelect?: () => void;
  onCompare?: () => void;
  actionLabel?: string;
};

export function FlightCard({
  flight,
  selected = false,
  onSelect,
  onCompare,
  actionLabel,
}: FlightCardProps) {
  return (
    <article
      className={`flight-card ${selected ? "flight-card-selected" : ""}`}
    >
      <div className="flight-card-number">
        <span>{flight.flightNumber}</span>
        <small>{flight.aircraftName}</small>
        {flight.operationalStatus === "delayed" && <Badge>DELAYED</Badge>}
      </div>
      <div className="flight-time">
        <strong>
          {formatTime(flight.departureAt, flight.origin.timezone)}
        </strong>
        <span>{flight.origin.iata}</span>
        <small>{flight.origin.city}</small>
      </div>
      <div className="flight-line">
        <small>{formatDuration(flightDurationMinutes(flight))}</small>
        <span>
          <i />
        </span>
        <em>Direct</em>
      </div>
      <div className="flight-time">
        <strong>
          {formatTime(flight.arrivalAt, flight.destination.timezone)}
        </strong>
        <span>{flight.destination.iata}</span>
        <small>{flight.destination.city}</small>
      </div>
      <div className="flight-fare">
        <small>{cabinLabel(flight.cabinClass)} fare</small>
        <strong>{money(flight.baseFareMinor)}</strong>
        <span>{flight.remainingSeats} seats available</span>
        {onCompare && (
          <button type="button" onClick={onCompare}>
            Compare cabins
          </button>
        )}
      </div>
      {onSelect && (
        <Button
          type="button"
          variant={selected ? "dark" : "outline"}
          onClick={onSelect}
        >
          {selected ? (
            <>
              <CheckIcon /> Selected
            </>
          ) : (
            <>
              {actionLabel ?? "Select"} <ArrowIcon />
            </>
          )}
        </Button>
      )}
    </article>
  );
}

export type NextAvailableFlightsProps = {
  fallback: NonNullable<SearchLegResult["nextAvailable"]>;
  onSelectFlight: (flight: FlightOption) => void;
};

export function NextAvailableFlights({
  fallback,
  onSelectFlight,
}: NextAvailableFlightsProps) {
  return (
    <div role="status">
      <div className="empty-flights">
        <h3>No flights on {formatDate(fallback.requestedDate)}</h3>
        <p>
          Next available: {formatDate(fallback.date)}. Selecting a flight will
          update your travel date.
        </p>
      </div>
      <div className="flight-list">
        {fallback.flights.map((flight) => (
          <FlightCard
            key={flight.id}
            flight={flight}
            actionLabel="Select next flight"
            onSelect={() => onSelectFlight(flight)}
          />
        ))}
      </div>
    </div>
  );
}

export type SelectedItineraryProps = {
  outbound: FlightOption;
  inbound?: FlightOption | null;
  cabin: CabinClass;
};

export function SelectedItinerary({
  outbound,
  inbound,
  cabin,
}: SelectedItineraryProps) {
  const total = outbound.baseFareMinor + (inbound?.baseFareMinor ?? 0);
  return (
    <aside className="itinerary-strip" aria-label="Selected itinerary">
      <div>
        <span>Trip</span>
        <strong>
          {outbound.origin.iata} <ArrowIcon /> {outbound.destination.iata}
          {inbound && (
            <>
              {" "}
              <ArrowIcon /> {inbound.destination.iata}
            </>
          )}
        </strong>
      </div>
      <div>
        <small>Outbound</small>
        <span>{formatDate(outbound.departureLocalDate)}</span>
        <b>{outbound.flightNumber}</b>
      </div>
      {inbound && (
        <div>
          <small>Return</small>
          <span>{formatDate(inbound.departureLocalDate)}</span>
          <b>{inbound.flightNumber}</b>
        </div>
      )}
      <div>
        <small>Cabin</small>
        <span>{cabinLabel(cabin)}</span>
        <b>{money(total)}</b>
      </div>
    </aside>
  );
}
