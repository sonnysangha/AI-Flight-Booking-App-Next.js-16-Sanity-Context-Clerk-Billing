"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { FlightOption, SeatView } from "@/lib/types";
import { CheckoutLoadingState } from "@/components/checkout/checkout-content";
import {
  ArrowIcon,
  ClockIcon,
  PlaneIcon,
  ShieldIcon,
  SparkIcon,
  TicketIcon,
  UserIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { BookingController } from "./use-booking-controller";
import { cabinLabel, formatDate, money } from "./booking-config";
import { BookingProgress, StickyActionBar } from "./booking-chrome";

export function ReviewStep({ controller }: { controller: BookingController }) {
  const router = useRouter();
  const { state } = controller;
  const {
    hold,
    selectedFlights,
    selectedSeats,
    form,
    passengerName,
    paymentScenario,
    secondsLeft,
    loading,
  } = state;
  const protectedCheckoutUrl =
    hold && !hold.bookingId.startsWith("demo-ui-")
      ? `/checkout?bookingId=${encodeURIComponent(hold.bookingId)}`
      : null;

  useEffect(() => {
    if (protectedCheckoutUrl) router.replace(protectedCheckoutUrl);
  }, [protectedCheckoutUrl, router]);

  if (!hold || !selectedFlights.outbound || !selectedSeats.outbound)
    return null;
  if (protectedCheckoutUrl) return <CheckoutLoadingState />;
  const legs = controller.requiredLegs
    .map((leg) => ({
      leg,
      flight: selectedFlights[leg],
      seat: selectedSeats[leg],
    }))
    .filter(
      (
        item,
      ): item is {
        leg: "outbound" | "inbound";
        flight: FlightOption;
        seat: SeatView;
      } => Boolean(item.flight && item.seat),
    );

  return (
    <section
      className="review-section booking-stage booking-stage-review"
      aria-labelledby="review-heading"
    >
      <BookingProgress stage="review" />
      <div className="hold-banner">
        <ClockIcon />
        <div>
          <strong>Your itinerary is on hold</strong>
          <span>
            {legs.length === 1
              ? "Your seat is protected."
              : "Both seats are protected."}
          </span>
        </div>
        <time>
          {String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:
          {String(secondsLeft % 60).padStart(2, "0")}
        </time>
      </div>

      <div className="review-grid">
        <div className="review-main">
          <h1 id="review-heading" tabIndex={-1}>
            Review and pay
          </h1>
          <div className="review-segments">
            {legs.map(({ leg, flight, seat }) => (
              <article key={leg}>
                <span>{leg === "outbound" ? "Outbound" : "Return"}</span>
                <div>
                  <strong>{flight.origin.iata}</strong>
                  <PlaneIcon />
                  <strong>{flight.destination.iata}</strong>
                </div>
                <p>
                  {formatDate(flight.departureLocalDate)} ·{" "}
                  {flight.flightNumber}
                </p>
                <b>
                  {cabinLabel(form.cabinClass)} · Seat {seat.seatCode}
                </b>
              </article>
            ))}
          </div>
          <div className="passenger-form">
            <label htmlFor="legal-name">
              <UserIcon /> Full legal name
            </label>
            <Input
              id="legal-name"
              autoComplete="name"
              value={passengerName}
              onChange={(event) =>
                controller.dispatch({
                  type: "PASSENGER_CHANGED",
                  name: event.target.value,
                })
              }
              placeholder="As shown on government ID"
            />
            <p>
              No passport, date of birth, card number or billing address is
              collected.
            </p>
          </div>
          <fieldset className="demo-payment">
            <legend>
              <TicketIcon /> Payment outcome (demo)
            </legend>
            <PaymentChoice
              value="success"
              checked={paymentScenario === "success"}
              title="Payment approved"
              detail="Creates the demo ticket in Sanity. No card is charged."
              onChange={() =>
                controller.dispatch({
                  type: "PAYMENT_CHANGED",
                  scenario: "success",
                })
              }
            />
            <PaymentChoice
              value="decline"
              checked={paymentScenario === "decline"}
              title="Simulate decline"
              detail="Tests the failure path while the hold stays active."
              onChange={() =>
                controller.dispatch({
                  type: "PAYMENT_CHANGED",
                  scenario: "decline",
                })
              }
            />
          </fieldset>
        </div>

        <aside className="price-card">
          <div className="price-card-head">
            <strong>Price summary</strong>
            <span>{cabinLabel(hold.quote.cabinClass)}</span>
          </div>
          <dl>
            <PriceRow
              label="Outbound fare"
              amount={hold.quote.outboundBaseFareMinor}
            />
            {hold.quote.inboundBaseFareMinor !== null && (
              <PriceRow
                label="Return fare"
                amount={hold.quote.inboundBaseFareMinor}
              />
            )}
            <PriceRow
              label={legs.length === 1 ? "Seat selection" : "Seat selections"}
              amount={hold.quote.seatFeesBeforeDiscountMinor}
            />
            {hold.quote.proDiscountMinor > 0 && (
              <div className="discount-line">
                <dt>
                  <SparkIcon /> Pro seat discount
                </dt>
                <dd>−{money(hold.quote.proDiscountMinor)}</dd>
              </div>
            )}
          </dl>
          <div className="price-total">
            <span>Total (USD)</span>
            <strong>{money(hold.quote.totalMinor)}</strong>
            <small>Demo payment</small>
          </div>
          <p>
            <ShieldIcon /> This price is held for the remaining time.
          </p>
        </aside>
      </div>

      <StickyActionBar
        summary={
          <p>
            <strong>{money(hold.quote.totalMinor)} total</strong>
            <small>
              {legs.length === 1
                ? "One seat and one ticket"
                : "Two seats and one ticket"}
            </small>
          </p>
        }
        action={
          <Button
            size="lg"
            type="button"
            disabled={loading || secondsLeft <= 0}
            onClick={() => void controller.confirmBooking()}
          >
            {loading ? "Confirming booking…" : "Complete demo booking"}{" "}
            <ArrowIcon />
          </Button>
        }
      />
    </section>
  );
}

export type PaymentChoiceProps = {
  value: string;
  checked: boolean;
  title: string;
  detail: string;
  onChange: () => void;
};

export function PaymentChoice({
  value,
  checked,
  title,
  detail,
  onChange,
}: PaymentChoiceProps) {
  return (
    <label>
      <input
        type="radio"
        name="payment"
        value={value}
        checked={checked}
        onChange={onChange}
      />
      <span>
        <strong>{title}</strong>
        <small>{detail}</small>
      </span>
    </label>
  );
}

export function PriceRow({ label, amount }: { label: string; amount: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{money(amount)}</dd>
    </div>
  );
}
