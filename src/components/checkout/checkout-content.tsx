import { SignInButton } from "@clerk/nextjs";
import Link from "next/link";
import type { ReactNode } from "react";
import type { CheckoutSummary, TripSegment, TripSummary } from "@/lib/types";
import {
  ArrowIcon,
  CheckIcon,
  ClockIcon,
  PlaneIcon,
  ShieldIcon,
  TicketIcon,
  UserIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cabinLabel } from "@/components/booking/booking-config";
import { BookingProgress } from "@/components/booking/booking-chrome";
import type {
  AgentCheckoutController,
  PaymentScenario,
} from "./use-agent-checkout";
import styles from "./checkout.module.css";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function money(minor: number) {
  return currency.format(minor / 100);
}

function localDate(iso: string, timezone: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: timezone,
  }).format(new Date(iso));
}

function localTime(iso: string, timezone: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: timezone,
  }).format(new Date(iso));
}

function duration(segment: TripSegment) {
  const minutes = Math.max(
    0,
    Math.round(
      (new Date(segment.arrivalAt).getTime() -
        new Date(segment.departureAt).getTime()) /
        60_000,
    ),
  );
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${hours}h${remainder ? ` ${remainder}m` : ""}`;
}

type CheckoutStateProps = {
  icon: ReactNode;
  eyebrow: string;
  title: string;
  children: ReactNode;
  action: ReactNode;
  tone?: "default" | "success" | "error";
};

function CheckoutState({
  icon,
  eyebrow,
  title,
  children,
  action,
  tone = "default",
}: CheckoutStateProps) {
  return (
    <section className={styles.state} data-tone={tone}>
      <div className={styles.stateMark}>{icon}</div>
      <div className={styles.stateCopy}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h1>{title}</h1>
        <div className={styles.stateDescription}>{children}</div>
      </div>
      <div className={styles.stateAction}>{action}</div>
    </section>
  );
}

export function CheckoutEmptyState() {
  return (
    <CheckoutState
      icon={<TicketIcon />}
      eyebrow="Checkout"
      title="Choose a trip first."
      action={
        <Button asChild className={styles.stateButton}>
          <Link href="/book">
            Search flights <ArrowIcon />
          </Link>
        </Button>
      }
    >
      <p>
        Select your flights and seats, or let the concierge prepare a trip for
        you.
      </p>
    </CheckoutState>
  );
}

export function CheckoutLoadingState() {
  return (
    <section className={styles.loading} aria-live="polite" aria-busy="true">
      <span className={styles.loadingMark} />
      <div>
        <p className={styles.eyebrow}>Protected checkout</p>
        <h1>Opening your trip…</h1>
        <p>Verifying the seat hold and locked fare.</p>
      </div>
    </section>
  );
}

export function CheckoutSignInState() {
  return (
    <CheckoutState
      icon={<ShieldIcon />}
      eyebrow="Private checkout"
      title="Sign in to continue."
      action={
        <SignInButton mode="modal">
          <Button type="button" className={styles.stateButton}>
            Sign in <ArrowIcon />
          </Button>
        </SignInButton>
      }
    >
      <p>
        This trip is private. Use the Clerk account that placed the seat hold to
        review and confirm it.
      </p>
    </CheckoutState>
  );
}

export function CheckoutErrorState({ message }: { message: string }) {
  return (
    <CheckoutState
      icon={<TicketIcon />}
      eyebrow="Hold unavailable"
      title="This checkout could not be opened."
      tone="error"
      action={
        <Button asChild variant="outline" className={styles.stateButton}>
          <Link href="/book">Return to flight search</Link>
        </Button>
      }
    >
      <p role="alert">{message}</p>
    </CheckoutState>
  );
}

export function CheckoutTicketState({ ticket }: { ticket: TripSummary }) {
  const seats = ticket.segments.map((segment) => segment.seatCode);
  const oneWay = ticket.tripType === "one-way";

  return (
    <CheckoutState
      icon={<CheckIcon />}
      eyebrow={`Ticket ${ticket.ticketNumber}`}
      title={oneWay ? "Your flight is confirmed." : "Your trip is confirmed."}
      tone="success"
      action={
        <Button asChild className={styles.stateButton}>
          <Link href="/my-trips">
            Open My Trips <ArrowIcon />
          </Link>
        </Button>
      }
    >
      <p>
        {ticket.passengerFullName}, your {cabinLabel(ticket.cabinClass)}{" "}
        {oneWay ? "seat" : "seats"} <strong>{seats.join(" and ")}</strong>{" "}
        {oneWay ? "is" : "are"} ticketed.
      </p>
    </CheckoutState>
  );
}

export function CheckoutAlreadyConfirmedState({
  summary,
}: {
  summary: CheckoutSummary;
}) {
  return (
    <CheckoutState
      icon={<CheckIcon />}
      eyebrow="Ticket issued"
      title="This trip is already confirmed."
      tone="success"
      action={
        <Button asChild className={styles.stateButton}>
          <Link href="/my-trips">
            Open My Trips <ArrowIcon />
          </Link>
        </Button>
      }
    >
      <p>
        Your {summary.segments.length === 1 ? "flight" : "two-flight trip"} is
        saved with its final fare and seat details.
      </p>
    </CheckoutState>
  );
}

export function CheckoutHoldTimer({ seconds }: { seconds: number }) {
  const expired = seconds <= 0;

  return (
    <div
      className={styles.timer}
      data-expired={expired || undefined}
      role="timer"
      aria-live={expired ? "assertive" : "off"}
      aria-label={
        expired ? "Seat hold expired" : `${seconds} seconds left on seat hold`
      }
    >
      <ClockIcon />
      <span>
        <small>{expired ? "Hold expired" : "Seats held for"}</small>
        <strong>
          {String(Math.floor(seconds / 60)).padStart(2, "0")}:
          {String(seconds % 60).padStart(2, "0")}
        </strong>
      </span>
    </div>
  );
}

export function CheckoutSegmentCard({ segment }: { segment: TripSegment }) {
  return (
    <article className={styles.segment}>
      <header className={styles.segmentHeader}>
        <span>
          {segment.direction === "outbound" ? "Outbound" : "Return"} ·{" "}
          {localDate(segment.departureAt, segment.origin.timezone)}
        </span>
        <strong>{segment.flightNumber}</strong>
      </header>

      <div className={styles.route}>
        <div className={styles.airport}>
          <time>{localTime(segment.departureAt, segment.origin.timezone)}</time>
          <strong>{segment.origin.iata}</strong>
          <small>{segment.origin.city}</small>
        </div>
        <div
          className={styles.routeLine}
          aria-label={`Direct flight, ${duration(segment)}`}
        >
          <span>{duration(segment)}</span>
          <span className={styles.routeTrack} aria-hidden="true">
            <PlaneIcon />
          </span>
          <small>Direct</small>
        </div>
        <div className={`${styles.airport} ${styles.airportArrival}`}>
          <time>
            {localTime(segment.arrivalAt, segment.destination.timezone)}
          </time>
          <strong>{segment.destination.iata}</strong>
          <small>{segment.destination.city}</small>
        </div>
      </div>

      <footer className={styles.segmentFooter}>
        <span>{cabinLabel(segment.cabinClass)}</span>
        <span>
          Seat <strong>{segment.seatCode}</strong> ·{" "}
          {segment.seatPosition.replace("-", " ")} ·{" "}
          {segment.seatProduct.replace("-", " ")}
        </span>
      </footer>
    </article>
  );
}

function SectionHeading({
  number,
  title,
  copy,
}: {
  number: string;
  title: string;
  copy: string;
}) {
  return (
    <header className={styles.sectionHeading}>
      <span>{number}</span>
      <div>
        <h2>{title}</h2>
        <p>{copy}</p>
      </div>
    </header>
  );
}

export type CheckoutPassengerProps = {
  fullName: string;
  onFullNameChange: (value: string) => void;
  error?: string;
};

export function CheckoutPassenger({
  fullName,
  onFullNameChange,
  error,
}: CheckoutPassengerProps) {
  return (
    <section className={styles.formSection}>
      <SectionHeading
        number="02"
        title="Traveller"
        copy="Enter the name exactly as it should appear on the ticket."
      />
      <div className={styles.nameField}>
        <label htmlFor="checkout-name">
          <UserIcon /> Full legal name
        </label>
        <Input
          id="checkout-name"
          className={styles.input}
          autoComplete="name"
          value={fullName}
          onChange={(event) => onFullNameChange(event.target.value)}
          placeholder="First and last name"
          aria-describedby={
            error ? "checkout-name-error" : "checkout-name-note"
          }
          aria-invalid={Boolean(error)}
        />
        {error ? (
          <p
            id="checkout-name-error"
            className={styles.fieldError}
            role="alert"
          >
            {error}
          </p>
        ) : (
          <p id="checkout-name-note">
            No passport, date of birth or payment details are stored.
          </p>
        )}
      </div>
    </section>
  );
}

export type DemoPaymentProps = {
  scenario: PaymentScenario;
  onScenarioChange: (scenario: PaymentScenario) => void;
  segmentCount: number;
  error?: string;
};

export function DemoPayment({
  scenario,
  onScenarioChange,
  segmentCount,
  error,
}: DemoPaymentProps) {
  return (
    <section className={styles.formSection}>
      <SectionHeading
        number="03"
        title="Payment simulation"
        copy="Choose the result you want to demonstrate. No card is charged."
      />
      <fieldset className={styles.paymentOptions}>
        <legend className="sr-only">Choose a dummy payment result</legend>
        <label data-selected={scenario === "success" || undefined}>
          <input
            type="radio"
            name="checkout-payment"
            checked={scenario === "success"}
            onChange={() => onScenarioChange("success")}
          />
          <span>
            <strong>Approve payment</strong>
            <small>
              Confirm {segmentCount === 1 ? "the seat" : "both seats"} and issue
              the demo ticket.
            </small>
          </span>
          <CheckIcon />
        </label>
        <label data-selected={scenario === "decline" || undefined}>
          <input
            type="radio"
            name="checkout-payment"
            checked={scenario === "decline"}
            onChange={() => onScenarioChange("decline")}
          />
          <span>
            <strong>Simulate a decline</strong>
            <small>
              Keep {segmentCount === 1 ? "the seat" : "both seats"} held until
              the timer expires.
            </small>
          </span>
          <TicketIcon />
        </label>
      </fieldset>
      {error && (
        <p className={styles.paymentError} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export type CheckoutPriceCardProps = {
  summary: CheckoutSummary;
  seconds: number;
  submitting: boolean;
  error: string;
};

export function CheckoutPriceCard({
  summary,
  seconds,
  submitting,
  error,
}: CheckoutPriceCardProps) {
  const expired = seconds <= 0;
  const buttonLabel = expired
    ? "Seat hold expired"
    : submitting
      ? "Issuing ticket…"
      : "Issue demo ticket";

  return (
    <aside className={styles.summary} aria-labelledby="fare-summary-heading">
      <header className={styles.summaryHeader}>
        <div>
          <p className={styles.eyebrow}>Locked quote</p>
          <h2 id="fare-summary-heading">Fare summary</h2>
        </div>
        <span>{cabinLabel(summary.cabinClass)}</span>
      </header>

      <dl className={styles.priceLines}>
        {summary.quote.segments.map((segment) => (
          <div key={segment.direction}>
            <dt>
              {segment.direction === "outbound" ? "Outbound" : "Return"}
              <small>Base fare</small>
            </dt>
            <dd>{money(segment.baseFareMinor)}</dd>
          </div>
        ))}
        <div>
          <dt>
            Seat selection
            <small>
              {summary.segments.map((segment) => segment.seatCode).join(" + ")}
            </small>
          </dt>
          <dd>{money(summary.quote.seatFeesBeforeDiscountMinor)}</dd>
        </div>
        {summary.quote.proDiscountMinor > 0 && (
          <div className={styles.discount}>
            <dt>
              Pro seat discount
              <small>
                {summary.quote.proDiscountRatePercent}% off seat fees
              </small>
            </dt>
            <dd>−{money(summary.quote.proDiscountMinor)}</dd>
          </div>
        )}
      </dl>

      <div className={styles.total}>
        <span>Total</span>
        <strong>{money(summary.quote.totalMinor)}</strong>
        <small>USD · dummy payment only</small>
      </div>

      {error && (
        <div className={styles.inlineError} role="alert">
          <span>Checkout</span>
          <p>{error}</p>
        </div>
      )}

      <Button
        size="lg"
        type="submit"
        className={styles.confirmButton}
        disabled={submitting || expired}
      >
        {buttonLabel}
        {!expired && !submitting && <ArrowIcon />}
      </Button>

      <p className={styles.lockNote}>
        <ShieldIcon /> Fare, cabin, seats and Pro discount stay locked until the
        timer ends.
      </p>
    </aside>
  );
}

export function CheckoutReady({
  summary,
  controller,
}: {
  summary: CheckoutSummary;
  controller: AgentCheckoutController;
}) {
  const expired = controller.seconds <= 0;
  const passengerError = controller.error.includes("full legal name")
    ? controller.error
    : "";
  const paymentError = controller.error.toLowerCase().includes("declined")
    ? controller.error
    : "";
  const summaryError = passengerError || paymentError ? "" : controller.error;

  return (
    <div className={styles.shell}>
      <div className={styles.progress}>
        <BookingProgress stage="review" />
      </div>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>
            <ShieldIcon /> Protected checkout
          </p>
          <h1>Review and confirm</h1>
          <p>One last check before your demo ticket is issued.</p>
        </div>
        <CheckoutHoldTimer seconds={controller.seconds} />
      </header>

      <form
        id="protected-checkout-form"
        className={styles.grid}
        aria-busy={controller.submitting}
        onSubmit={(event) => {
          event.preventDefault();
          void controller.confirm();
        }}
      >
        <div className={styles.details}>
          <section className={styles.itinerarySection}>
            <SectionHeading
              number="01"
              title="Itinerary"
              copy={`${summary.tripType === "one-way" ? "One-way flight" : "Round trip"} · ${summary.segments.length === 1 ? "1 seat" : "2 seats"}`}
            />
            <div className={styles.segments}>
              {summary.segments.map((segment) => (
                <CheckoutSegmentCard
                  key={segment.direction}
                  segment={segment}
                />
              ))}
            </div>
          </section>

          <CheckoutPassenger
            fullName={controller.fullName}
            onFullNameChange={controller.setFullName}
            error={passengerError}
          />
          <DemoPayment
            scenario={controller.scenario}
            onScenarioChange={controller.setScenario}
            segmentCount={summary.segments.length}
            error={paymentError}
          />
        </div>

        <CheckoutPriceCard
          summary={summary}
          seconds={controller.seconds}
          submitting={controller.submitting}
          error={summaryError}
        />
      </form>

      <div className={styles.mobileAction}>
        <span>
          <small>Total · USD</small>
          <strong>{money(summary.quote.totalMinor)}</strong>
        </span>
        <Button
          type="submit"
          form="protected-checkout-form"
          disabled={controller.submitting || expired}
        >
          {expired
            ? "Hold expired"
            : controller.submitting
              ? "Issuing…"
              : "Issue ticket"}
          {!expired && !controller.submitting && <ArrowIcon />}
        </Button>
      </div>
    </div>
  );
}
