"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  CabinClass,
  FlightOption,
  UpcomingFlightsResponse,
} from "@/lib/types";
import { ArrowIcon, PlaneIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiMessage, cabinLabel } from "./booking-config";
import { FlightCard } from "./booking-search";

export type UpcomingFlightFilters = {
  originIata: string;
  destinationIata: string;
  cabinClass: CabinClass;
};

export type UseUpcomingFlightsOptions = UpcomingFlightFilters & {
  enabled: boolean;
  limit?: number;
};

async function fetchUpcomingPage(
  filters: UpcomingFlightFilters,
  limit: number,
  cursor?: string,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    originIata: filters.originIata,
    destinationIata: filters.destinationIata,
    cabinClass: filters.cabinClass,
    limit: String(limit),
  });
  if (cursor) params.set("cursor", cursor);
  const response = await fetch(`/api/flights/upcoming?${params}`, { signal });
  if (!response.ok) throw new Error(await apiMessage(response));
  return (await response.json()) as UpcomingFlightsResponse;
}

function upcomingError(caught: unknown) {
  return caught instanceof Error
    ? caught.message
    : "Upcoming flights are unavailable.";
}

export function useUpcomingFlights({
  enabled,
  originIata,
  destinationIata,
  cabinClass,
  limit = 6,
}: UseUpcomingFlightsOptions) {
  const [flights, setFlights] = useState<FlightOption[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void fetchUpcomingPage(
      { originIata, destinationIata, cabinClass },
      limit,
      undefined,
      controller.signal,
    )
      .then((body) => {
        setFlights(body.flights);
        setNextCursor(body.pageInfo.nextCursor);
        setHasNextPage(body.pageInfo.hasNextPage);
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError")
          return;
        setError(upcomingError(caught));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [cabinClass, destinationIata, enabled, limit, originIata]);

  const loadMore = useCallback(() => {
    if (!loading && hasNextPage && nextCursor) {
      setLoading(true);
      setError("");
      void fetchUpcomingPage(
        { originIata, destinationIata, cabinClass },
        limit,
        nextCursor,
      )
        .then((body) => {
          setFlights((current) => [...current, ...body.flights]);
          setNextCursor(body.pageInfo.nextCursor);
          setHasNextPage(body.pageInfo.hasNextPage);
        })
        .catch((caught: unknown) => setError(upcomingError(caught)))
        .finally(() => setLoading(false));
    }
  }, [
    cabinClass,
    destinationIata,
    hasNextPage,
    limit,
    loading,
    nextCursor,
    originIata,
  ]);

  return { flights, loading, error, hasNextPage, loadMore };
}

export type UpcomingFlightsProps = UpcomingFlightFilters & {
  enabled?: boolean;
  onChoose: (flight: FlightOption) => void;
};

export function UpcomingFlights({
  enabled = true,
  originIata,
  destinationIata,
  cabinClass,
  onChoose,
}: UpcomingFlightsProps) {
  const { flights, loading, error, hasNextPage, loadMore } = useUpcomingFlights(
    {
      enabled,
      originIata,
      destinationIata,
      cabinClass,
    },
  );

  return (
    <section className="results-section" aria-labelledby="upcoming-heading">
      <div className="results-heading">
        <div>
          <Badge>UPCOMING SCHEDULE</Badge>
          <h2 id="upcoming-heading">Next departures, ready when you are.</h2>
          <p>
            {originIata} to {destinationIata} · {cabinLabel(cabinClass)} ·
            loaded directly from Sanity
          </p>
        </div>
      </div>

      {error ? (
        <div className="empty-flights" role="status">
          <PlaneIcon />
          <h3>Schedule preview unavailable</h3>
          <p>{error}</p>
        </div>
      ) : flights.length ? (
        <div className="flight-list">
          {flights.map((flight) => (
            <FlightCard
              key={flight.id}
              flight={flight}
              actionLabel="View flight"
              onSelect={() => onChoose(flight)}
            />
          ))}
        </div>
      ) : (
        <div className="empty-flights" aria-live="polite">
          <span className={loading ? "loading-orbit" : undefined} />
          <h3>
            {loading ? "Loading the next departures…" : "No upcoming flights"}
          </h3>
          {!loading && <p>Try another route or cabin above.</p>}
        </div>
      )}

      {hasNextPage && (
        <div className="search-action-row">
          <p>Flights are loaded a page at a time to keep the schedule quick.</p>
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={loadMore}
          >
            {loading ? "Loading…" : "Load more flights"} <ArrowIcon />
          </Button>
        </div>
      )}
    </section>
  );
}
