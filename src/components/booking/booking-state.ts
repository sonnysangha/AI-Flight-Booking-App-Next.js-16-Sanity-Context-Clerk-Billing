import type {
  CabinClass,
  FlightOption,
  FlightSearchInput,
  FlightSearchResponse,
  HoldItineraryResult,
  SeatMapResponse,
  SeatView,
  TripSummary,
} from "@/lib/types";
import {
  type DataMode,
  type JourneyStage,
  type ResultLeg,
  futureDate,
  repriceFlight,
  repriceSearchResponse,
} from "./booking-config";

export type SelectedFlights = Record<ResultLeg, FlightOption | null>;
export type SeatMaps = Record<ResultLeg, SeatMapResponse | null>;
export type SelectedSeats = Partial<Record<ResultLeg, SeatView>>;

export type BookingState = {
  form: FlightSearchInput;
  result: FlightSearchResponse | null;
  activeLeg: ResultLeg;
  selectedFlights: SelectedFlights;
  stage: JourneyStage;
  seatLeg: ResultLeg;
  seatMaps: SeatMaps;
  selectedSeats: SelectedSeats;
  hold: HoldItineraryResult | null;
  confirmed: TripSummary | null;
  passengerName: string;
  paymentScenario: "success" | "decline";
  secondsLeft: number;
  loading: boolean;
  error: string;
  notice: string;
  dataMode: DataMode;
  compareFlight: FlightOption | null;
};

export type BookingAction =
  | { type: "FORM_UPDATED"; form: FlightSearchInput; notice?: string }
  | { type: "SEARCH_STARTED"; form: FlightSearchInput }
  | {
      type: "SEARCH_SUCCEEDED";
      result: FlightSearchResponse;
      dataMode: DataMode;
      notice?: string;
    }
  | { type: "SEARCH_FAILED"; message: string }
  | { type: "ACTIVE_LEG_CHANGED"; leg: ResultLeg }
  | { type: "FLIGHT_SELECTED"; leg: ResultLeg; flight: FlightOption }
  | { type: "SEAT_MAPS_READY"; maps: SeatMaps }
  | { type: "SEAT_LEG_CHANGED"; leg: ResultLeg }
  | { type: "SEAT_SELECTED"; leg: ResultLeg; seat: SeatView }
  | { type: "HOLD_CREATED"; hold: HoldItineraryResult; notice?: string }
  | { type: "PASSENGER_CHANGED"; name: string }
  | { type: "PAYMENT_CHANGED"; scenario: "success" | "decline" }
  | { type: "SECONDS_CHANGED"; seconds: number }
  | { type: "CONFIRMED"; trip: TripSummary }
  | { type: "STAGE_CHANGED"; stage: JourneyStage }
  | { type: "COMPARE_CHANGED"; flight: FlightOption | null }
  | { type: "ERROR_CHANGED"; message: string }
  | { type: "NOTICE_CHANGED"; message: string; dataMode?: DataMode }
  | { type: "LOADING_CHANGED"; loading: boolean }
  | { type: "RESET" };

const initialForm: FlightSearchInput = {
  tripType: "round-trip",
  originIata: "LHR",
  destinationIata: "CDG",
  departDate: futureDate(2),
  returnDate: futureDate(5),
  cabinClass: "economy",
};

export const initialBookingState: BookingState = {
  form: initialForm,
  result: null,
  activeLeg: "outbound",
  selectedFlights: { outbound: null, inbound: null },
  stage: "search",
  seatLeg: "outbound",
  seatMaps: { outbound: null, inbound: null },
  selectedSeats: {},
  hold: null,
  confirmed: null,
  passengerName: "",
  paymentScenario: "success",
  secondsLeft: 0,
  loading: false,
  error: "",
  notice: "",
  dataMode: "live",
  compareFlight: null,
};

const allowedTransitions: Record<JourneyStage, JourneyStage[]> = {
  search: ["search", "seats"],
  seats: ["search", "seats", "review"],
  review: ["seats", "review", "confirmed"],
  confirmed: ["search", "confirmed"],
};

export function canTransitionStage(from: JourneyStage, to: JourneyStage) {
  return allowedTransitions[from].includes(to);
}

function preserveFlight(
  current: FlightOption | null,
  candidates: FlightOption[],
  cabinClass: CabinClass,
) {
  return (
    candidates.find((flight) => flight.id === current?.id) ??
    repriceFlight(current, cabinClass)
  );
}

export function bookingReducer(
  state: BookingState,
  action: BookingAction,
): BookingState {
  switch (action.type) {
    case "FORM_UPDATED": {
      const cabinChanged = action.form.cabinClass !== state.form.cabinClass;
      const tripTypeChanged = action.form.tripType !== state.form.tripType;
      const itineraryChanged = cabinChanged || tripTypeChanged;

      return {
        ...state,
        form: action.form,
        result: tripTypeChanged
          ? null
          : state.result && cabinChanged
            ? repriceSearchResponse(state.result, action.form.cabinClass)
            : state.result,
        selectedFlights: {
          outbound: cabinChanged
            ? repriceFlight(
                state.selectedFlights.outbound,
                action.form.cabinClass,
              )
            : state.selectedFlights.outbound,
          inbound:
            action.form.tripType === "one-way"
              ? null
              : cabinChanged
                ? repriceFlight(
                    state.selectedFlights.inbound,
                    action.form.cabinClass,
                  )
                : state.selectedFlights.inbound,
        },
        activeLeg: tripTypeChanged ? "outbound" : state.activeLeg,
        seatLeg: tripTypeChanged ? "outbound" : state.seatLeg,
        selectedSeats: itineraryChanged ? {} : state.selectedSeats,
        seatMaps: itineraryChanged
          ? { outbound: null, inbound: null }
          : state.seatMaps,
        hold: itineraryChanged ? null : state.hold,
        confirmed: itineraryChanged ? null : state.confirmed,
        notice: action.notice ?? state.notice,
      };
    }
    case "SEARCH_STARTED":
      return {
        ...state,
        form: action.form,
        loading: true,
        error: "",
        notice: "",
      };
    case "SEARCH_SUCCEEDED":
      return {
        ...state,
        loading: false,
        result: action.result,
        dataMode: action.dataMode,
        notice: action.notice ?? "",
        selectedFlights: {
          outbound: preserveFlight(
            state.selectedFlights.outbound,
            action.result.outbound.flights,
            action.result.query.cabinClass,
          ),
          inbound: action.result.inbound
            ? preserveFlight(
                state.selectedFlights.inbound,
                action.result.inbound.flights,
                action.result.query.cabinClass,
              )
            : null,
        },
      };
    case "SEARCH_FAILED":
      return { ...state, loading: false, error: action.message };
    case "ACTIVE_LEG_CHANGED":
      return { ...state, activeLeg: action.leg };
    case "FLIGHT_SELECTED": {
      const selectedFlights = {
        ...state.selectedFlights,
        [action.leg]: action.flight,
      };
      return {
        ...state,
        selectedFlights,
        activeLeg:
          action.leg === "outbound" && state.form.tripType === "round-trip"
            ? "inbound"
            : state.activeLeg,
      };
    }
    case "SEAT_MAPS_READY":
      return {
        ...state,
        seatMaps: action.maps,
        seatLeg: "outbound",
        stage: "seats",
        loading: false,
      };
    case "SEAT_LEG_CHANGED":
      return { ...state, seatLeg: action.leg };
    case "SEAT_SELECTED":
      return {
        ...state,
        selectedSeats: { ...state.selectedSeats, [action.leg]: action.seat },
      };
    case "HOLD_CREATED":
      return {
        ...state,
        hold: action.hold,
        stage: "review",
        loading: false,
        notice: action.notice ?? state.notice,
      };
    case "PASSENGER_CHANGED":
      return { ...state, passengerName: action.name };
    case "PAYMENT_CHANGED":
      return { ...state, paymentScenario: action.scenario };
    case "SECONDS_CHANGED":
      return { ...state, secondsLeft: action.seconds };
    case "CONFIRMED":
      return {
        ...state,
        confirmed: action.trip,
        stage: "confirmed",
        loading: false,
      };
    case "STAGE_CHANGED":
      return canTransitionStage(state.stage, action.stage)
        ? { ...state, stage: action.stage }
        : state;
    case "COMPARE_CHANGED":
      return { ...state, compareFlight: action.flight };
    case "ERROR_CHANGED":
      return { ...state, error: action.message };
    case "NOTICE_CHANGED":
      return {
        ...state,
        notice: action.message,
        dataMode: action.dataMode ?? state.dataMode,
      };
    case "LOADING_CHANGED":
      return { ...state, loading: action.loading };
    case "RESET":
      return { ...initialBookingState, form: state.form };
  }
}
