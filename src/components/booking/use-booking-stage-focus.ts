"use client";

import { useEffect, useRef } from "react";
import type { JourneyStage, ResultLeg } from "./booking-config";

export type BookingViewState = {
  stage: JourneyStage;
  hasResults: boolean;
  editingSearch: boolean;
  activeLeg: ResultLeg;
  seatLeg: ResultLeg;
};

function bookingViewKey({
  stage,
  hasResults,
  editingSearch,
  activeLeg,
  seatLeg,
}: BookingViewState) {
  if (stage === "search") {
    if (editingSearch) return "search-edit";
    return hasResults ? `flights-${activeLeg}` : "search-form";
  }
  if (stage === "seats") return `seats-${seatLeg}`;
  return stage;
}

function focusTargetId(viewKey: string) {
  if (viewKey.startsWith("flights-")) return "flight-selection-heading";
  if (viewKey.startsWith("seats-")) return "seat-selection-heading";
  if (viewKey === "review") return "review-heading";
  if (viewKey === "confirmed") return "confirmation-heading";
  return "search-heading";
}

export function useBookingStageFocus(view: BookingViewState) {
  const viewKey = bookingViewKey(view);
  const previousViewRef = useRef(viewKey);

  useEffect(() => {
    if (previousViewRef.current === viewKey) return;
    previousViewRef.current = viewKey;

    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(focusTargetId(viewKey));
      if (!target) return;
      const stage = target.closest<HTMLElement>(".booking-stage");
      const scrollTarget = viewKey.startsWith("flights-")
        ? document.querySelector<HTMLElement>(".booking-page-heading") ?? stage
        : stage;

      (scrollTarget ?? target).scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
      target.focus({ preventScroll: true });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [viewKey]);

  return viewKey;
}
