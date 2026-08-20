"use client";

import type {
  CabinClass,
  CabinSeatSection,
  SeatMapResponse,
  SeatView,
} from "@/lib/types";
import { CheckIcon, PlaneIcon, SeatIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export type SeatMapProps = {
  map: SeatMapResponse | null;
  selectedCabin: CabinClass;
  selectedSeat?: string;
  loading?: boolean;
  onSelect: (seat: SeatView) => void;
  onChangeCabin: () => void;
};

const cabinName: Record<CabinClass, string> = {
  first: "First Class",
  business: "Business Class",
  economy: "Economy",
};
const money = (minor: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(minor / 100);

export type SeatRowProps = {
  section: CabinSeatSection;
  row: number;
  active: boolean;
  selectedSeat?: string;
  onSelect: (seat: SeatView) => void;
};

export function SeatRow({
  section,
  row,
  active,
  selectedSeat,
  onSelect,
}: SeatRowProps) {
  const seats = section.seats.filter((seat) => seat.row === row);
  const splitAt = section.cabinClass === "first" ? [1, 3] : seats.length / 2;
  const groups = Array.isArray(splitAt)
    ? [seats.slice(0, 1), seats.slice(1, 3), seats.slice(3)]
    : [seats.slice(0, splitAt), seats.slice(splitAt)];
  return (
    <div
      className={`aircraft-row aircraft-row-${section.cabinClass}`}
      data-row={row}
    >
      <span className="row-number" aria-hidden="true">
        {row}
      </span>
      <div className="seat-groups">
        {groups.map((group, groupIndex) => (
          <div className="seat-group" key={`${row}-${groupIndex}`}>
            {group.map((seat) => {
              const chosen = selectedSeat === seat.seatCode;
              return (
                <Tooltip key={seat.seatCode}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className={`seat seat-${section.cabinClass} ${!seat.available ? "seat-unavailable" : ""} ${chosen ? "seat-chosen" : ""}`}
                      disabled={!active || !seat.selectable}
                      aria-label={seat.ariaLabel}
                      aria-pressed={chosen}
                      onClick={() => onSelect(seat)}
                    >
                      {chosen ? <CheckIcon /> : <SeatIcon />}
                      <span>{seat.seatCode}</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{seat.ariaLabel}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SeatMap({
  map,
  selectedCabin,
  selectedSeat,
  loading,
  onSelect,
  onChangeCabin,
}: SeatMapProps) {
  if (loading || !map)
    return (
      <div className="seat-map-loading" aria-live="polite">
        <span className="loading-orbit" />
        <p>Loading live aircraft inventory…</p>
      </div>
    );
  return (
    <TooltipProvider delayDuration={250}>
      <div className="seat-map-layout">
        <div className="seat-map-legend" aria-label="Seat legend">
          <span>
            <i className="legend-seat legend-available" />
            Available
          </span>
          <span>
            <i className="legend-seat legend-selected" />
            Selected
          </span>
          <span>
            <i className="legend-seat legend-unavailable" />
            Unavailable
          </span>
        </div>
        <div className="aircraft-shell">
          <div className="aircraft-nose">
            <PlaneIcon />
            <span>Front</span>
          </div>
          <div className="aircraft-body">
            {map.cabins.map((section) => {
              const active = section.cabinClass === selectedCabin;
              return (
                <section
                  key={section.cabinClass}
                  className={`cabin-section cabin-${section.cabinClass} ${active ? "cabin-active" : "cabin-muted"}`}
                  aria-label={`${section.name} cabin`}
                >
                  <header className="cabin-header">
                    <div className="cabin-heading-copy">
                      <h3>{section.name}</h3>
                      <p>{section.description}</p>
                    </div>
                    <div className="cabin-metrics">
                      <span className="cabin-availability">
                        {section.remainingSeats} available
                      </span>
                      <span>
                        from <strong>{money(section.startingFareMinor)}</strong>
                      </span>
                    </div>
                  </header>
                  <div className="cabin-amenities">
                    {section.amenities.map((amenity) => (
                      <span key={amenity}>
                        <CheckIcon />
                        {amenity}
                      </span>
                    ))}
                  </div>
                  {!active && (
                    <div className="muted-cabin-note">
                      Choose {cabinName[section.cabinClass]} to select these
                      seats
                    </div>
                  )}
                  <div className="cabin-rows">
                    {section.rows.map((row) => (
                      <SeatRow
                        key={row}
                        section={section}
                        row={row}
                        active={active}
                        selectedSeat={selectedSeat}
                        onSelect={onSelect}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
          <div className="aircraft-tail" aria-hidden="true" />
        </div>
        <div className="seat-map-footer">
          <p>
            Only <strong>{cabinName[selectedCabin]}</strong> seats can be selected.
          </p>
          <Button type="button" variant="outline" onClick={onChangeCabin}>
            Change cabin
          </Button>
        </div>
      </div>
    </TooltipProvider>
  );
}
