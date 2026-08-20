"use client";

import { useSyncExternalStore } from "react";
import { addCalendarDays } from "@/lib/dates";
import type { CabinClass, FlightSearchInput, TripType } from "@/lib/types";
import {
  ArrowIcon,
  CalendarIcon,
  LocationIcon,
  ShieldIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AIRPORTS } from "./demo-data";
import {
  CABIN_ORDER,
  cabinLabel,
  cabinCopy,
  formatDate,
  futureDate,
  tripTypeLabel,
} from "./booking-config";

function subscribeToMinimumDate(onStoreChange: () => void) {
  const interval = window.setInterval(onStoreChange, 60_000);
  window.addEventListener("focus", onStoreChange);
  return () => {
    window.clearInterval(interval);
    window.removeEventListener("focus", onStoreChange);
  };
}

const getMinimumDate = () => futureDate(0);
const getServerMinimumDate = () => "";

export type SearchFormProps = {
  value: FlightSearchInput;
  onChange: (next: FlightSearchInput) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  loading: boolean;
  compact?: boolean;
};

export function SearchForm({
  value,
  onChange,
  onSubmit,
  onCancel,
  loading,
  compact = false,
}: SearchFormProps) {
  const minimumDate = useSyncExternalStore(
    subscribeToMinimumDate,
    getMinimumDate,
    getServerMinimumDate,
  );
  const update = (next: Partial<FlightSearchInput>) =>
    onChange({ ...value, ...next } as FlightSearchInput);
  const setTripType = (tripType: TripType) => {
    if (tripType === "one-way") {
      onChange({
        tripType,
        originIata: value.originIata,
        destinationIata: value.destinationIata,
        departDate: value.departDate,
        cabinClass: value.cabinClass,
        maxBudgetMinor: value.maxBudgetMinor,
        preferredTime: value.preferredTime,
      });
      return;
    }
    onChange({
      ...value,
      tripType,
      returnDate:
        "returnDate" in value && value.returnDate
          ? value.returnDate
          : addCalendarDays(value.departDate, 3),
    });
  };
  const swap = () =>
    update({
      originIata: value.destinationIata,
      destinationIata: value.originIata,
    });

  return (
    <section
      className="search-console"
      aria-labelledby="search-heading"
      data-compact={compact || undefined}
      data-trip-type={value.tripType}
    >
      <div className="search-console-top">
        <div className="search-heading-copy">
          <h2 id="search-heading" tabIndex={-1}>Search flights</h2>
          <p className="search-meta">
            {tripTypeLabel(value.tripType)} · 1 traveller
          </p>
        </div>
        <div className="leg-switcher" aria-label="Trip type">
          {(["one-way", "round-trip"] as TripType[]).map((tripType) => (
            <button
              className={value.tripType === tripType ? "active" : ""}
              type="button"
              key={tripType}
              aria-pressed={value.tripType === tripType}
              onClick={() => setTripType(tripType)}
            >
              {tripTypeLabel(tripType)}
            </button>
          ))}
        </div>
      </div>

      <div className="route-grid">
        <AirportField
          id="origin"
          label="From"
          value={value.originIata}
          onChange={(originIata) => update({ originIata })}
        />
        <button
          className="swap-route"
          type="button"
          onClick={swap}
          aria-label="Swap origin and destination"
        >
          <ArrowIcon />
        </button>
        <AirportField
          id="destination"
          label="To"
          value={value.destinationIata}
          onChange={(destinationIata) => update({ destinationIata })}
        />
        <DateField
          id="depart-date"
          label="Depart"
          value={value.departDate}
          min={minimumDate}
          onChange={(departDate) => update({ departDate })}
        />
        {value.tripType === "round-trip" && (
          <DateField
            id="return-date"
            label="Return"
            value={value.returnDate}
            min={value.departDate}
            onChange={(returnDate) => update({ returnDate })}
          />
        )}
      </div>

      <fieldset className="cabin-fieldset">
        <legend>Cabin</legend>
        <Tabs
          value={value.cabinClass}
          onValueChange={(cabinClass) =>
            update({ cabinClass: cabinClass as CabinClass })
          }
        >
          <TabsList className="cabin-tabs">
            {CABIN_ORDER.map((cabin) => (
              <TabsTrigger
                value={cabin}
                key={cabin}
                className={`cabin-tab cabin-tab-${cabin}`}
              >
                <span className="cabin-tab-copy">
                  <strong className="cabin-tab-label">{cabinCopy[cabin].label}</strong>
                  <span className="cabin-tab-detail">{cabinCopy[cabin].description}</span>
                </span>
                <span className="cabin-tab-layout">{cabinCopy[cabin].seats}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          {CABIN_ORDER.map((cabin) => (
            <TabsContent className="sr-only" value={cabin} key={cabin}>
              {cabinCopy[cabin].label}: {cabinCopy[cabin].description},{" "}
              {cabinCopy[cabin].seats}.
            </TabsContent>
          ))}
        </Tabs>
      </fieldset>

      <div className="search-action-row">
        <p>
          <ShieldIcon /> Prices and seats are checked again before booking.
        </p>
        <div className="search-form-actions">
          {onCancel && (
            <Button
              variant="outline"
              size="lg"
              type="button"
              onClick={onCancel}
              disabled={loading}
            >
              Cancel
            </Button>
          )}
          <Button size="lg" type="button" onClick={onSubmit} disabled={loading}>
            {loading ? (
              "Searching…"
            ) : (
              <>
                Search flights <ArrowIcon />
              </>
            )}
          </Button>
        </div>
      </div>
    </section>
  );
}

export type SearchSummaryProps = {
  value: FlightSearchInput;
  onEdit: () => void;
};

export function SearchSummary({ value, onEdit }: SearchSummaryProps) {
  const origin = AIRPORTS.find((airport) => airport.iata === value.originIata);
  const destination = AIRPORTS.find(
    (airport) => airport.iata === value.destinationIata,
  );

  return (
    <section className="search-summary" aria-labelledby="search-summary-heading">
      <div className="search-summary-route">
        <span>{origin?.city ?? value.originIata}</span>
        <strong id="search-summary-heading">
          {value.originIata} <ArrowIcon /> {value.destinationIata}
        </strong>
        <span>{destination?.city ?? value.destinationIata}</span>
      </div>
      <dl className="search-summary-details">
        <div>
          <dt>{value.tripType === "one-way" ? "Departure" : "Dates"}</dt>
          <dd>
            {formatDate(value.departDate)}
            {value.tripType === "round-trip" && (
              <> – {formatDate(value.returnDate)}</>
            )}
          </dd>
        </div>
        <div>
          <dt>Trip</dt>
          <dd>{tripTypeLabel(value.tripType)} · 1 traveller</dd>
        </div>
        <div>
          <dt>Cabin</dt>
          <dd>{cabinLabel(value.cabinClass)}</dd>
        </div>
      </dl>
      <Button
        className="search-summary-action"
        variant="outline"
        type="button"
        onClick={onEdit}
      >
        Edit search
      </Button>
    </section>
  );
}

export type AirportFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (iata: string) => void;
};

export function AirportField({
  id,
  label,
  value,
  onChange,
}: AirportFieldProps) {
  const labelId = `${id}-label`;
  return (
    <div className="field-block">
      <label id={labelId}>{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-labelledby={labelId}>
          <LocationIcon />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {AIRPORTS.map((airport) => (
            <SelectItem key={airport.iata} value={airport.iata}>
              <span className="airport-option">
                <strong>{airport.iata}</strong>
                <span>{airport.city}</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export type DateFieldProps = {
  id: string;
  label: string;
  value: string;
  min: string;
  onChange: (date: string) => void;
};

export function DateField({ id, label, value, min, onChange }: DateFieldProps) {
  return (
    <div className="field-block">
      <label htmlFor={id}>{label}</label>
      <div className="input-with-icon">
        <CalendarIcon />
        <Input
          id={id}
          type="date"
          value={value}
          min={min}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}
