"use client";

import { SignInButton } from "@clerk/nextjs";
import { addCalendarDays } from "@/lib/dates";
import { ArrowIcon, CheckIcon, SeatIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { BookingController } from "./use-booking-controller";
import { cabinLabel } from "./booking-config";
import { FlexibleDates } from "./flight-controls";
import {
  FlightCard,
  NextAvailableFlights,
  SelectedItinerary,
} from "./flight-card";

export type FlightResultsStepProps = {
  controller: BookingController;
  isSignedIn: boolean;
};

export function FlightResultsStep({
  controller,
  isSignedIn,
}: FlightResultsStepProps) {
  const { state, activeResult, activeFlights, activeSelection } = controller;
  const { result, form, activeLeg, selectedFlights, loading } = state;
  if (!result || !activeResult) return null;
  const destination =
    activeLeg === "outbound"
      ? result.query.destinationIata
      : result.query.originIata;

  return (
    <section
      className="results-section booking-stage booking-stage-flights"
      aria-labelledby="flight-selection-heading"
      data-active-leg={activeLeg}
    >
      <div className="results-heading">
        <div className="results-heading-copy">
          <h2 id="flight-selection-heading" tabIndex={-1}>
            {activeLeg === "outbound" ? "Choose an outbound flight" : "Choose a return flight"}
          </h2>
          <p>
            To {destination} · {cabinLabel(form.cabinClass)}
          </p>
        </div>
        {form.tripType === "round-trip" && (
          <div className="leg-switcher" aria-label="Itinerary leg">
            <button
              className={activeLeg === "outbound" ? "active" : ""}
              type="button"
              onClick={() =>
                controller.dispatch({
                  type: "ACTIVE_LEG_CHANGED",
                  leg: "outbound",
                })
              }
            >
              Outbound {selectedFlights.outbound && <CheckIcon />}
            </button>
            <button
              className={activeLeg === "inbound" ? "active" : ""}
              type="button"
              disabled={!selectedFlights.outbound}
              onClick={() =>
                controller.dispatch({
                  type: "ACTIVE_LEG_CHANGED",
                  leg: "inbound",
                })
              }
            >
              Return {selectedFlights.inbound && <CheckIcon />}
            </button>
          </div>
        )}
      </div>

      <FlexibleDates
        dates={activeResult.flexibleDates}
        onSelect={(date) => void controller.chooseFlexibleDate(activeLeg, date)}
        onMove={(days) =>
          void controller.chooseFlexibleDate(
            activeLeg,
            addCalendarDays(activeResult.selectedDate, days),
          )
        }
      />

      <div className="flight-list">
        {activeFlights.length ? (
          activeFlights.map((flight) => (
            <FlightCard
              key={flight.id}
              flight={flight}
              selected={activeSelection?.id === flight.id}
              onCompare={() =>
                controller.dispatch({ type: "COMPARE_CHANGED", flight })
              }
              onSelect={() => controller.selectFlight(activeLeg, flight)}
            />
          ))
        ) : activeResult.nextAvailable ? (
          <NextAvailableFlights
            fallback={activeResult.nextAvailable}
            onSelectFlight={(flight) =>
              void controller.selectNextAvailableFlight(activeLeg, flight)
            }
          />
        ) : (
          <div className="empty-flights">
            <h3>No matching flights</h3>
            <p>Try the previous or next day. Your route and cabin stay selected.</p>
          </div>
        )}
      </div>

      {controller.selectedFlightsAvailable && selectedFlights.outbound && (
        <div className="selection-checkpoint">
          <SelectedItinerary
            outbound={selectedFlights.outbound}
            inbound={selectedFlights.inbound}
            cabin={form.cabinClass}
          />
          <div className="checkpoint-action">
            {isSignedIn ? (
              <Button
                size="lg"
                type="button"
                onClick={() => void controller.continueToSeats()}
                disabled={loading}
              >
                {loading ? "Loading aircraft…" : "Choose seats"} <SeatIcon />
              </Button>
            ) : (
              <SignInButton mode="modal">
                <Button size="lg" type="button">
                  Sign in to choose seats <ArrowIcon />
                </Button>
              </SignInButton>
            )}
            <small>Sign in is required to reserve a seat.</small>
          </div>
        </div>
      )}
    </section>
  );
}
