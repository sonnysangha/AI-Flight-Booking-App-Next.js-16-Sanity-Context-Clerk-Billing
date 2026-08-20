"use client";

import { useEffect, useMemo, useReducer } from "react";
import { useRouter } from "next/navigation";
import { addCalendarDays, ensureInboundAfterOutbound } from "@/lib/dates";
import type {
  FlightOption,
  FlightSearchInput,
  ItinerarySegments,
  TripSegment,
} from "@/lib/types";
import { buildDemoSearch, buildDemoSeatMap } from "./demo-data";
import {
  fetchFlightSearch,
  fetchSeatMap,
  holdItinerary,
  confirmItinerary,
} from "./booking-api";
import { type ResultLeg, itineraryLegs } from "./booking-config";
import { buildDemoQuote, toTripSegment } from "./booking-demo";
import { bookingReducer, initialBookingState } from "./booking-state";

export type UseBookingControllerOptions = {
  isSignedIn: boolean;
  hasProDiscount: boolean;
};

export function useBookingController({
  isSignedIn,
  hasProDiscount,
}: UseBookingControllerOptions) {
  const router = useRouter();
  const [state, dispatch] = useReducer(bookingReducer, initialBookingState);
  const { form, result, selectedFlights, selectedSeats, hold } = state;

  useEffect(() => {
    if (!hold) return;
    const tick = () =>
      dispatch({
        type: "SECONDS_CHANGED",
        seconds: Math.max(
          0,
          Math.floor((new Date(hold.expiresAt).getTime() - Date.now()) / 1000),
        ),
      });
    tick();
    const timer = window.setInterval(tick, 1_000);
    return () => window.clearInterval(timer);
  }, [hold]);

  const validInboundFlights = useMemo(
    () =>
      result?.inbound?.flights.filter(
        (flight) =>
          !selectedFlights.outbound ||
          ensureInboundAfterOutbound(
            selectedFlights.outbound.arrivalAt,
            flight.departureAt,
          ),
      ) ?? [],
    [result, selectedFlights.outbound],
  );

  const requiredLegs = itineraryLegs(form.tripType);
  const selectedFlightsAvailable = requiredLegs.every((leg) => {
    const flight = selectedFlights[leg];
    return Boolean(
      flight &&
      flight.cabinClass === form.cabinClass &&
      flight.remainingSeats > 0,
    );
  });
  const selectedSeatsComplete = requiredLegs.every((leg) => selectedSeats[leg]);

  const updateForm = (next: FlightSearchInput) => {
    const cabinChanged = next.cabinClass !== form.cabinClass;
    dispatch({
      type: "FORM_UPDATED",
      form: next,
      notice: cabinChanged
        ? "Cabin changed. Flight IDs stay selected while fares and live seats are revalidated."
        : undefined,
    });
  };

  const search = async (override?: Partial<FlightSearchInput>) => {
    const query = { ...form, ...override } as FlightSearchInput;
    if (query.originIata === query.destinationIata) {
      dispatch({
        type: "SEARCH_FAILED",
        message: "Origin and destination need to be different airports.",
      });
      return false;
    }
    if (
      query.tripType === "round-trip" &&
      query.returnDate < query.departDate
    ) {
      dispatch({
        type: "SEARCH_FAILED",
        message: "Choose a return date on or after your departure date.",
      });
      return false;
    }
    dispatch({ type: "SEARCH_STARTED", form: query });
    try {
      dispatch({
        type: "SEARCH_SUCCEEDED",
        result: await fetchFlightSearch(query),
        dataMode: "live",
      });
      return true;
    } catch (caught) {
      dispatch({
        type: "SEARCH_SUCCEEDED",
        result: buildDemoSearch(query),
        dataMode: "sample",
        notice: `${caught instanceof Error ? caught.message : "Live schedule unavailable"} Showing the built-in demo schedule.`,
      });
      return true;
    }
  };

  const chooseFlexibleDate = async (leg: ResultLeg, date: string) => {
    if (leg === "inbound" && form.tripType === "one-way") return;
    const override: Partial<FlightSearchInput> =
      leg === "outbound"
        ? {
            departDate: date,
            ...(form.tripType === "round-trip"
              ? {
                  returnDate:
                    date >= form.returnDate
                      ? addCalendarDays(date, 3)
                      : form.returnDate,
                }
              : {}),
          }
        : { returnDate: date };
    dispatch({ type: "ACTIVE_LEG_CHANGED", leg });
    await search(override);
  };

  const chooseUpcomingFlight = async (flight: FlightOption) => {
    dispatch({ type: "ACTIVE_LEG_CHANGED", leg: "outbound" });
    await search({
      originIata: flight.origin.iata,
      destinationIata: flight.destination.iata,
      departDate: flight.departureLocalDate,
      cabinClass: flight.cabinClass,
    });
  };

  const selectFlight = (leg: ResultLeg, flight: FlightOption) =>
    dispatch({ type: "FLIGHT_SELECTED", leg, flight });

  const selectNextAvailableFlight = async (
    leg: ResultLeg,
    flight: FlightOption,
  ) => {
    await chooseFlexibleDate(leg, flight.departureLocalDate);
    selectFlight(leg, flight);
  };

  const loadMap = async (flight: FlightOption) => {
    try {
      return await fetchSeatMap(flight.id, form.cabinClass);
    } catch {
      dispatch({
        type: "NOTICE_CHANGED",
        dataMode: "sample",
        message:
          "Live seat inventory is unavailable, so this map uses clearly marked demo availability.",
      });
      return buildDemoSeatMap(flight, form.cabinClass);
    }
  };

  const continueToSeats = async () => {
    if (!isSignedIn || !selectedFlightsAvailable || !selectedFlights.outbound)
      return;
    dispatch({ type: "LOADING_CHANGED", loading: true });
    dispatch({ type: "ERROR_CHANGED", message: "" });
    const outboundMap = await loadMap(selectedFlights.outbound);
    const inboundMap = selectedFlights.inbound
      ? await loadMap(selectedFlights.inbound)
      : null;
    dispatch({
      type: "SEAT_MAPS_READY",
      maps: { outbound: outboundMap, inbound: inboundMap },
    });
  };

  const createHold = async () => {
    if (!selectedFlights.outbound || !selectedSeats.outbound) return;
    if (
      form.tripType === "round-trip" &&
      (!selectedFlights.inbound || !selectedSeats.inbound)
    )
      return;
    dispatch({ type: "LOADING_CHANGED", loading: true });
    dispatch({ type: "ERROR_CHANGED", message: "" });
    const requestId = crypto.randomUUID();
    const selection =
      form.tripType === "one-way"
        ? {
            tripType: form.tripType,
            cabinClass: form.cabinClass,
            outbound: {
              flightId: selectedFlights.outbound.id,
              seatCode: selectedSeats.outbound.seatCode,
            },
          }
        : {
            tripType: form.tripType,
            cabinClass: form.cabinClass,
            outbound: {
              flightId: selectedFlights.outbound.id,
              seatCode: selectedSeats.outbound.seatCode,
            },
            inbound: {
              flightId: selectedFlights.inbound!.id,
              seatCode: selectedSeats.inbound!.seatCode,
            },
          };
    try {
      const createdHold = await holdItinerary({ requestId, selection });
      router.push(
        `/checkout?bookingId=${encodeURIComponent(createdHold.bookingId)}`,
      );
    } catch (caught) {
      if (state.dataMode === "sample") {
        const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
        const quote = buildDemoQuote(state, expiresAt, hasProDiscount);
        dispatch({
          type: "HOLD_CREATED",
          hold: {
            bookingId: `demo-ui-${requestId}`,
            tripType: form.tripType,
            expiresAt,
            quote,
            checkoutUrl: "#demo-checkout",
          },
          notice:
            "This local UI hold demonstrates the flow only; it is not stored in Sanity.",
        });
      } else {
        dispatch({
          type: "ERROR_CHANGED",
          message:
            caught instanceof Error
              ? caught.message
              : "Those seats could not be held. Refresh the map and try again.",
        });
        dispatch({ type: "LOADING_CHANGED", loading: false });
      }
    }
  };

  const confirmBooking = async () => {
    if (!hold || !selectedFlights.outbound || !selectedSeats.outbound) return;
    if (state.passengerName.trim().split(/\s+/).length < 2) {
      dispatch({
        type: "ERROR_CHANGED",
        message:
          "Enter the traveller’s full legal name (at least first and last name).",
      });
      return;
    }
    dispatch({ type: "LOADING_CHANGED", loading: true });
    dispatch({ type: "ERROR_CHANGED", message: "" });
    if (hold.bookingId.startsWith("demo-ui-")) {
      if (state.paymentScenario === "decline") {
        dispatch({
          type: "ERROR_CHANGED",
          message:
            "Demo payment declined. Your seats remain held until the timer expires.",
        });
        dispatch({ type: "LOADING_CHANGED", loading: false });
        return;
      }
      const segments = [
        toTripSegment(
          "outbound",
          selectedFlights.outbound,
          selectedSeats.outbound,
          form.cabinClass,
        ),
        ...(selectedFlights.inbound && selectedSeats.inbound
          ? [
              toTripSegment(
                "inbound",
                selectedFlights.inbound,
                selectedSeats.inbound,
                form.cabinClass,
              ),
            ]
          : []),
      ] as ItinerarySegments<TripSegment>;
      dispatch({
        type: "CONFIRMED",
        trip: {
          bookingId: hold.bookingId,
          tripType: form.tripType,
          ticketId: `ticket-${hold.bookingId}`,
          ticketNumber: `AD-${Date.now().toString().slice(-8)}`,
          status: "confirmed",
          bookedAt: new Date().toISOString(),
          passengerFullName: state.passengerName.trim(),
          cabinClass: form.cabinClass,
          segments,
          quote: hold.quote,
        },
      });
      return;
    }
    try {
      const body = await confirmItinerary({
        bookingId: hold.bookingId,
        passenger: { fullName: state.passengerName.trim() },
        paymentScenario: state.paymentScenario,
      });
      if (body.status === "declined") {
        dispatch({ type: "ERROR_CHANGED", message: body.message });
        dispatch({ type: "LOADING_CHANGED", loading: false });
      } else dispatch({ type: "CONFIRMED", trip: body.ticket });
    } catch (caught) {
      dispatch({
        type: "ERROR_CHANGED",
        message:
          caught instanceof Error
            ? caught.message
            : "Booking confirmation failed.",
      });
      dispatch({ type: "LOADING_CHANGED", loading: false });
    }
  };

  const activeResult =
    state.activeLeg === "outbound" ? result?.outbound : result?.inbound;
  const activeFlights =
    state.activeLeg === "outbound"
      ? (activeResult?.flights ?? [])
      : validInboundFlights;
  const activeSelection = selectedFlights[state.activeLeg];

  return {
    state,
    dispatch,
    requiredLegs,
    activeResult,
    activeFlights,
    activeSelection,
    selectedFlightsAvailable,
    selectedSeatsComplete,
    hasProDiscount,
    updateForm,
    search,
    chooseFlexibleDate,
    chooseUpcomingFlight,
    selectFlight,
    selectNextAvailableFlight,
    continueToSeats,
    createHold,
    confirmBooking,
    reset: () => dispatch({ type: "RESET" }),
  };
}

export type BookingController = ReturnType<typeof useBookingController>;
