"use client";

import Link from "next/link";
import { ArrowIcon, CheckIcon, PlaneIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { BookingController } from "./use-booking-controller";
import { cabinLabel, money, tripTypeLabel } from "./booking-config";
import { BookingProgress } from "./booking-chrome";

export function ConfirmationStep({
  controller,
}: {
  controller: BookingController;
}) {
  const { confirmed } = controller.state;
  if (!confirmed) return null;
  const seats = confirmed.segments
    .map((segment) => segment.seatCode)
    .join(" · ");
  return (
    <section
      className="confirmation-section booking-stage booking-stage-confirmed"
      aria-labelledby="confirmation-heading"
    >
      <BookingProgress stage="confirmed" />
      <div className="confirmation-mark">
        <CheckIcon />
      </div>
      <h1 id="confirmation-heading" tabIndex={-1}>Booking confirmed</h1>
      <p>
        A {tripTypeLabel(confirmed.tripType).toLowerCase()} demo ticket has
        been created for <strong>{confirmed.passengerFullName}</strong>.
      </p>
      <article className="boarding-pass">
        <div className="boarding-main">
          <div className="boarding-brand">
            <span className="brand-mark">
              <PlaneIcon />
            </span>
            <span>
              AERODESK
              <small>{tripTypeLabel(confirmed.tripType).toUpperCase()}</small>
            </span>
          </div>
          <div className="boarding-route">
            <strong>{confirmed.segments[0].origin.iata}</strong>
            <span>
              <PlaneIcon />
              <i />
            </span>
            <strong>{confirmed.segments[0].destination.iata}</strong>
          </div>
          <div className="boarding-details">
            <span>
              <small>PASSENGER</small>
              {confirmed.passengerFullName}
            </span>
            <span>
              <small>CABIN</small>
              {cabinLabel(confirmed.cabinClass)}
            </span>
            <span>
              <small>SEAT{confirmed.segments.length > 1 ? "S" : ""}</small>
              {seats}
            </span>
          </div>
        </div>
        <div className="boarding-stub">
          <small>TICKET</small>
          <strong>{confirmed.ticketNumber}</strong>
          <span className="barcode" aria-hidden="true" />
          <b>{money(confirmed.quote.totalMinor)}</b>
        </div>
      </article>
      <div className="confirmation-actions">
        <Button asChild size="lg">
          <Link href="/my-trips">
            View trip <ArrowIcon />
          </Link>
        </Button>
        <Button
          variant="outline"
          size="lg"
          type="button"
          onClick={() => {
            controller.reset();
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches
                ? "auto"
                : "smooth",
            });
          }}
        >
          Book another trip
        </Button>
      </div>
    </section>
  );
}
