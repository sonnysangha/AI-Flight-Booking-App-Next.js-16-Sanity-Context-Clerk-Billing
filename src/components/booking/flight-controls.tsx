"use client";

import { useEffect, useRef } from "react";
import type { FlightOption, FlexibleDateOption } from "@/lib/types";
import { ChevronIcon } from "@/components/icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CABIN_ORDER,
  cabinCopy,
  cabinLabel,
  formatDate,
  money,
} from "./booking-config";

export type FlexibleDatesProps = {
  dates: FlexibleDateOption[];
  onSelect: (date: string) => void;
  onMove: (days: number) => void;
};

export function FlexibleDates({ dates, onSelect, onMove }: FlexibleDatesProps) {
  const selectedRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const selected = selectedRef.current;
    const strip = selected?.parentElement;
    if (!selected || !strip || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollTo({
      left: Math.max(
        0,
        selected.offsetLeft - (strip.clientWidth - selected.clientWidth) / 2,
      ),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }, [dates]);

  return (
    <div className="flex-date-wrap">
      <button
        className="date-arrow date-arrow-left"
        type="button"
        onClick={() => onMove(-1)}
        aria-label="Previous day"
      >
        <ChevronIcon />
      </button>
      <div
        className="flex-dates"
        role="group"
        aria-label="Flexible travel dates"
      >
        {dates.map((date) => (
          <button
            ref={date.selected ? selectedRef : undefined}
            type="button"
            key={date.date}
            aria-pressed={date.selected}
            className={
              date.selected ? "flex-date flex-date-active" : "flex-date"
            }
            onClick={() => onSelect(date.date)}
          >
            <span>{formatDate(date.date, { weekday: "short" })}</span>
            <strong>
              {formatDate(date.date, { month: "short", day: "numeric" })}
            </strong>
            <small>
              {date.fromFareMinor === null
                ? "No flights"
                : `from ${money(date.fromFareMinor)}`}
            </small>
          </button>
        ))}
      </div>
      <button
        className="date-arrow"
        type="button"
        onClick={() => onMove(1)}
        aria-label="Next day"
      >
        <ChevronIcon />
      </button>
    </div>
  );
}

export type CabinComparisonProps = {
  flight: FlightOption | null;
  inbound: FlightOption | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CabinComparison({
  flight,
  inbound,
  open,
  onOpenChange,
}: CabinComparisonProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Compare cabins</DialogTitle>
          <DialogDescription>
            Base fares for the selected flight. Pro discounts apply only to
            paid seat selection.
          </DialogDescription>
        </DialogHeader>
        {flight && (
          <div className="comparison-table">
            {CABIN_ORDER.map((cabin) => {
              const outboundFare = flight.cabinFares.find(
                (fare) => fare.cabinClass === cabin,
              );
              const inboundFare = inbound?.cabinFares.find(
                (fare) => fare.cabinClass === cabin,
              );
              const total = inbound
                ? outboundFare && inboundFare
                  ? outboundFare.baseFareMinor + inboundFare.baseFareMinor
                  : null
                : outboundFare?.baseFareMinor;
              return (
                <div
                  key={cabin}
                  className={`comparison-row comparison-${cabin}`}
                >
                  <div className="comparison-cabin">
                    <strong>{cabinLabel(cabin)}</strong>
                    <small>{cabinCopy[cabin].description}</small>
                  </div>
                  <span>{outboundFare?.remainingSeats ?? 0} left</span>
                  <b>
                    {typeof total === "number" ? money(total) : "Unavailable"}
                    <small>{inbound ? "round trip" : "one way"}</small>
                  </b>
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
