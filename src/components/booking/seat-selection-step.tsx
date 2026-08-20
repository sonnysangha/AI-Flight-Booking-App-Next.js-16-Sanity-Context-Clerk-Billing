"use client";

import { ArrowIcon, CheckIcon, ClockIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { BookingController } from "./use-booking-controller";
import { cabinLabel } from "./booking-config";
import { BookingActionBar, BookingProgress } from "./booking-chrome";
import { SelectedItinerary } from "./flight-card";
import { SeatMap } from "./seat-map";

export function SeatSelectionStep({
  controller,
  onEditSearch,
}: {
  controller: BookingController;
  onEditSearch: () => void;
}) {
  const { state, requiredLegs } = controller;
  const { form, seatLeg, selectedFlights, selectedSeats, seatMaps, loading } =
    state;
  const flight = selectedFlights[seatLeg];
  if (!flight || !selectedFlights.outbound) return null;
  const nextLeg = requiredLegs[requiredLegs.indexOf(seatLeg) + 1];
  const selectedSeat = selectedSeats[seatLeg];

  return (
    <section
      id="seat-selection"
      className="seat-selection-section booking-stage booking-stage-seats"
      aria-labelledby="seat-selection-heading"
      data-active-leg={seatLeg}
    >
      <BookingProgress stage="seats" />
      <SelectedItinerary
        outbound={selectedFlights.outbound}
        inbound={selectedFlights.inbound}
        cabin={form.cabinClass}
      />
      <div className="seat-step-header">
        <div className="seat-step-heading-copy">
          <h1 id="seat-selection-heading" tabIndex={-1}>
            Choose an {seatLeg === "outbound" ? "outbound" : "return"} seat
          </h1>
          <p>
            {flight.flightNumber} · {flight.origin.iata} to{" "}
            {flight.destination.iata} · {cabinLabel(form.cabinClass)}
          </p>
        </div>
        {requiredLegs.length > 1 && (
          <div className="seat-step-tabs" aria-label="Seat selection leg">
            {requiredLegs.map((leg, index) => (
              <button
                className={
                  seatLeg === leg ? "active" : selectedSeats[leg] ? "done" : ""
                }
                type="button"
                key={leg}
                disabled={index > 0 && !selectedSeats.outbound}
                onClick={() =>
                  controller.dispatch({ type: "SEAT_LEG_CHANGED", leg })
                }
              >
                {leg === "outbound" ? "Outbound" : "Return"}{" "}
                {selectedSeats[leg] && <CheckIcon />}
              </button>
            ))}
          </div>
        )}
      </div>

      <SeatMap
        map={seatMaps[seatLeg]}
        selectedCabin={form.cabinClass}
        selectedSeat={selectedSeat?.seatCode}
        onSelect={(seat) =>
          controller.dispatch({ type: "SEAT_SELECTED", leg: seatLeg, seat })
        }
        onChangeCabin={onEditSearch}
      />

      <BookingActionBar
        seat={selectedSeat}
        cabin={cabinLabel(form.cabinClass)}
        hasProDiscount={controller.hasProDiscount}
        action={
          nextLeg ? (
            <Button
              type="button"
              size="lg"
              disabled={!selectedSeat}
              onClick={() =>
                controller.dispatch({ type: "SEAT_LEG_CHANGED", leg: nextLeg })
              }
            >
              Continue to return seat <ArrowIcon />
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              disabled={!controller.selectedSeatsComplete || loading}
              onClick={() => void controller.createHold()}
            >
              {loading ? "Holding seats…" : "Continue to checkout"}{" "}
              {loading ? <ClockIcon /> : <ArrowIcon />}
            </Button>
          )
        }
      />
    </section>
  );
}
