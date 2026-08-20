"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import type {
  ApiErrorBody,
  TripSegment,
  TripSummary,
  TripsResponse,
} from "@/lib/types";
import {
  ArrowIcon,
  CalendarIcon,
  PlaneIcon,
  TicketIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  cabinLabel,
  money,
  tripTypeLabel,
} from "@/components/booking/booking-config";

export const tripDateTime = (iso: string, timezone: string) =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(iso));

export async function fetchTrips() {
  const response = await fetch("/api/trips");
  if (!response.ok) {
    const body = (await response.json()) as ApiErrorBody;
    throw new Error(body.error?.message ?? "Could not load trips.");
  }
  return (await response.json()) as TripsResponse;
}

export function useTrips(enabled: boolean) {
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void fetchTrips()
      .then((body) => {
        if (active) setTrips(body.trips);
      })
      .catch((caught: unknown) => {
        if (active)
          setError(
            caught instanceof Error ? caught.message : "Could not load trips.",
          );
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [enabled]);

  return { trips, loading: enabled && !loaded, error };
}

export type TripSegmentCardProps = { segment: TripSegment };

export function TripSegmentCard({ segment }: TripSegmentCardProps) {
  return (
    <section>
      <div className="trip-direction">
        <span>{segment.direction.toUpperCase()}</span>
        <b>{segment.flightNumber}</b>
      </div>
      <div className="trip-route">
        <div>
          <strong>{segment.origin.iata}</strong>
          <small>{segment.origin.city}</small>
        </div>
        <span>
          <PlaneIcon />
          <i />
        </span>
        <div>
          <strong>{segment.destination.iata}</strong>
          <small>{segment.destination.city}</small>
        </div>
      </div>
      <div className="trip-meta">
        <span>
          <CalendarIcon />
          <small>DEPARTS</small>
          <strong>
            {tripDateTime(segment.departureAt, segment.origin.timezone)}
          </strong>
        </span>
        <span className="trip-seat">
          <small>SEAT</small>
          <strong>{segment.seatCode}</strong>
        </span>
      </div>
    </section>
  );
}

export type TripCardProps = { trip: TripSummary };

export function TripCard({ trip }: TripCardProps) {
  const first = trip.segments[0];
  return (
    <article className="trip-card">
      <header>
        <div>
          <Badge>
            CONFIRMED · {tripTypeLabel(trip.tripType).toUpperCase()}
          </Badge>
          <h2>
            {first.origin.city} <ArrowIcon /> {first.destination.city}
          </h2>
          <p>
            Booked{" "}
            {new Intl.DateTimeFormat("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            }).format(new Date(trip.bookedAt))}
          </p>
        </div>
        <div className="trip-ticket-number">
          <TicketIcon />
          <span>
            <small>TICKET NUMBER</small>
            <strong>{trip.ticketNumber}</strong>
          </span>
        </div>
      </header>
      <div className="trip-passenger">
        <span>
          <small>PASSENGER</small>
          <strong>{trip.passengerFullName}</strong>
        </span>
        <span>
          <small>CABIN</small>
          <strong>{cabinLabel(trip.cabinClass)}</strong>
        </span>
        <span>
          <small>PAID · DEMO</small>
          <strong>{money(trip.quote.totalMinor)}</strong>
        </span>
      </div>
      <div className="trip-segments">
        {trip.segments.map((segment) => (
          <TripSegmentCard key={segment.direction} segment={segment} />
        ))}
      </div>
      <footer>
        <p>
          This is a demonstration ticket. It cannot be used for real travel.
        </p>
        <Badge>SANITY TICKET SNAPSHOT</Badge>
      </footer>
    </article>
  );
}

export function TripsList() {
  const { isLoaded, isSignedIn } = useAuth();
  const { trips, loading, error } = useTrips(Boolean(isLoaded && isSignedIn));

  if (!isLoaded || (isSignedIn && loading)) {
    return (
      <div className="trips-loading">
        <span className="loading-orbit" />
        <p>Retrieving your private ticket file…</p>
      </div>
    );
  }
  if (!isSignedIn) return <TripsSignIn />;
  if (error) return <TripsError message={error} />;
  if (!trips.length) return <TripsEmpty />;
  return (
    <div className="trips-stack">
      {trips.map((trip) => (
        <TripCard key={trip.ticketId} trip={trip} />
      ))}
    </div>
  );
}

export function TripsSignIn() {
  return (
    <div className="auth-gate-page">
      <div className="auth-gate-card">
        <TicketIcon />
        <h2>Your tickets stay private.</h2>
        <p>Sign in with the Clerk account used to book this itinerary.</p>
        <SignInButton mode="modal">
          <Button type="button">Sign in to view trips</Button>
        </SignInButton>
      </div>
    </div>
  );
}

export function TripsError({ message }: { message: string }) {
  return (
    <div className="trips-empty">
      <PlaneIcon />
      <h2>The ticket desk is unavailable.</h2>
      <p>{message}</p>
      <Button
        type="button"
        variant="outline"
        onClick={() => window.location.reload()}
      >
        Try again
      </Button>
    </div>
  );
}

export function TripsEmpty() {
  return (
    <div className="trips-empty">
      <PlaneIcon />
      <h2>No journeys on file—yet.</h2>
      <p>
        Your one-way or round-trip demo ticket will appear here after
        confirmation.
      </p>
      <Button asChild>
        <a href="/book">
          Book your first trip <ArrowIcon />
        </a>
      </Button>
    </div>
  );
}
