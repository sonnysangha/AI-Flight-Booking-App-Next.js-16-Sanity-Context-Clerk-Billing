import type { ReactNode } from "react";
import type { SeatView } from "@/lib/types";
import { CheckIcon } from "@/components/icons";
import { type JourneyStage, money } from "./booking-config";
import styles from "./booking-progress.module.css";

export type BookingProgressProps = { stage: JourneyStage };

export function BookingProgress({ stage }: BookingProgressProps) {
  const current =
    stage === "search" ? 1 : stage === "seats" ? 2 : stage === "review" ? 3 : 4;
  return (
    <ol
      className={styles.progress}
      data-current-step={current}
      aria-label={`Booking step ${current} of 4`}
    >
      {["Flights", "Seats", "Review", "Ticket"].map((label, index) => {
        const step = index + 1;
        return (
          <li
            className={`${styles.step} ${
              step < current
                ? styles.complete
                : step === current
                  ? styles.current
                  : ""
            }`}
            key={label}
            aria-current={step === current ? "step" : undefined}
          >
            <span className={styles.marker} aria-hidden="true">
              {step < current ? <CheckIcon /> : step}
            </span>
            <span className={styles.label}>{label}</span>
            <span className="sr-only">
              {step < current
                ? ", completed"
                : step === current
                  ? ", current step"
                  : ", upcoming"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export type StatusBannerProps = {
  error: string;
  notice: string;
  sample: boolean;
};

export function StatusBanner({ error, notice, sample }: StatusBannerProps) {
  if (!error && !notice) return null;
  return (
    <div
      className={error ? "status-banner status-error" : "status-banner"}
      role={error ? "alert" : "status"}
    >
      <span>{sample ? "Demo" : "Update"}</span>
      <p>{error || notice}</p>
    </div>
  );
}

export function FocusedBookingIntro({ stage }: { stage: JourneyStage }) {
  if (stage !== "search") return null;
  return (
    <header className="results-heading booking-page-heading">
      <div className="booking-page-heading-copy">
        <h1>Book a flight</h1>
        <p>Select your flights and seats, then complete a demo payment.</p>
      </div>
      <BookingProgress stage="search" />
    </header>
  );
}

export type StickyActionBarProps = { summary: ReactNode; action: ReactNode };

export function StickyActionBar({ summary, action }: StickyActionBarProps) {
  return (
    <div className="seat-checkpoint" aria-live="polite">
      <div>{summary}</div>
      {action}
    </div>
  );
}

export type BookingActionBarProps = {
  seat?: SeatView;
  cabin: string;
  hasProDiscount: boolean;
  action: ReactNode;
};

export function BookingActionBar({
  seat,
  cabin,
  hasProDiscount,
  action,
}: BookingActionBarProps) {
  return (
    <StickyActionBar
      action={action}
      summary={
        seat ? (
          <>
            <span className="selected-seat-token">{seat.seatCode}</span>
            <p>
              <strong>{seat.position.replace("-", " ")}</strong>
              <small>
                Seat fee {money(seat.seatFeeMinor)}
                {hasProDiscount && " · 20% Pro discount at quote"}
              </small>
            </p>
          </>
        ) : (
          <p>
            <strong>No seat selected yet</strong>
            <small>Only {cabin} seats are selectable.</small>
          </p>
        )
      }
    />
  );
}
