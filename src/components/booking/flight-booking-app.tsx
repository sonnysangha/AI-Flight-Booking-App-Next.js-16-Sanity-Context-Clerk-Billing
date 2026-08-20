"use client";

import { useAuth } from "@clerk/nextjs";
import { useState } from "react";
import type { FlightSearchInput } from "@/lib/types";
import { CabinComparison, SearchForm, SearchSummary } from "./booking-search";
import {
  ConfirmationStep,
  FlightResultsStep,
  FocusedBookingIntro,
  ReviewStep,
  SeatSelectionStep,
  StatusBanner,
} from "./booking-steps";
import { BookingHero, ContextBoundaryStory } from "./booking-discovery";
import { UpcomingFlights } from "./upcoming-flights";
import { useBookingController } from "./use-booking-controller";
import { useBookingStageFocus } from "./use-booking-stage-focus";

export function FlightBookingApp({ focused = false }: { focused?: boolean }) {
  const { isSignedIn, has } = useAuth();
  const controller = useBookingController({
    isSignedIn: Boolean(isSignedIn),
    hasProDiscount: Boolean(has?.({ feature: "seat_selection_discount" })),
  });
  const { state } = controller;
  const [searchDraft, setSearchDraft] = useState<FlightSearchInput | null>(null);
  const editingSearch = searchDraft !== null;
  const discoveryVisible = !focused && state.stage === "search" && !state.result;
  const upcomingVisible = discoveryVisible;
  const bookingView = useBookingStageFocus({
    stage: state.stage,
    hasResults: Boolean(state.result),
    editingSearch,
    activeLeg: state.activeLeg,
    seatLeg: state.seatLeg,
  });

  const openSearchEditor = () => setSearchDraft(state.form);
  const cancelSearchEditor = () => {
    controller.dispatch({ type: "ERROR_CHANGED", message: "" });
    setSearchDraft(null);
  };
  const submitSearch = async () => {
    const succeeded = await controller.search(searchDraft ?? state.form);
    if (!succeeded) return;
    controller.dispatch({ type: "ACTIVE_LEG_CHANGED", leg: "outbound" });
    setSearchDraft(null);
  };

  return (
    <>
      {discoveryVisible && (
        <BookingHero />
      )}

      <div
        className={`booking-container ${focused || state.stage !== "search" || state.result ? "booking-container-focused" : ""} ${discoveryVisible ? "booking-container-after-hero" : ""}`}
        data-booking-stage={state.stage}
        data-booking-view={bookingView}
      >
        {focused && <FocusedBookingIntro stage={state.stage} />}

        {state.stage === "search" && (!state.result || editingSearch) && (
          <SearchForm
            compact={focused}
            value={searchDraft ?? state.form}
            onChange={editingSearch ? setSearchDraft : controller.updateForm}
            onSubmit={() => void submitSearch()}
            onCancel={state.result ? cancelSearchEditor : undefined}
            loading={state.loading}
          />
        )}

        {state.stage === "search" && state.result && !editingSearch && (
          <SearchSummary value={state.form} onEdit={openSearchEditor} />
        )}

        <StatusBanner
          error={state.error}
          notice={state.notice}
          sample={state.dataMode === "sample"}
        />

        {state.stage === "search" && !editingSearch && (
          <FlightResultsStep
            controller={controller}
            isSignedIn={Boolean(isSignedIn)}
          />
        )}
        {state.stage === "seats" && (
          <SeatSelectionStep
            controller={controller}
            onEditSearch={() => {
              controller.dispatch({ type: "STAGE_CHANGED", stage: "search" });
              openSearchEditor();
            }}
          />
        )}
        {state.stage === "review" && <ReviewStep controller={controller} />}
        {state.stage === "confirmed" && (
          <ConfirmationStep controller={controller} />
        )}

        {upcomingVisible && (
          <UpcomingFlights
            key={`${state.form.originIata}-${state.form.destinationIata}-${state.form.cabinClass}`}
            originIata={state.form.originIata}
            destinationIata={state.form.destinationIata}
            cabinClass={state.form.cabinClass}
            onChoose={(flight) => void controller.chooseUpcomingFlight(flight)}
          />
        )}
      </div>

      {upcomingVisible && <ContextBoundaryStory />}

      <CabinComparison
        flight={state.compareFlight}
        inbound={state.selectedFlights.inbound}
        open={Boolean(state.compareFlight)}
        onOpenChange={(open) =>
          !open &&
          controller.dispatch({ type: "COMPARE_CHANGED", flight: null })
        }
      />
    </>
  );
}
