"use client";

import { useCallback, useEffect, useState } from "react";
import type { CheckoutSummary, TripSummary } from "@/lib/types";
import { confirmCheckout, fetchCheckoutSummary } from "./checkout-api";

export type PaymentScenario = "success" | "decline";

export type UseAgentCheckoutOptions = {
  bookingId: string | null;
  isLoaded: boolean;
  isSignedIn: boolean | undefined;
};

export function useAgentCheckout({
  bookingId,
  isLoaded,
  isSignedIn,
}: UseAgentCheckoutOptions) {
  const [summary, setSummary] = useState<CheckoutSummary | null>(null);
  const [ticket, setTicket] = useState<TripSummary | null>(null);
  const [fullName, setFullName] = useState("");
  const [scenario, setScenario] = useState<PaymentScenario>("success");
  const [seconds, setSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !bookingId) return;
    const controller = new AbortController();

    void fetchCheckoutSummary(bookingId, controller.signal)
      .then((body) => {
        setSummary(body);
        setSeconds(body.remainingSeconds);
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError")
          return;
        setError(
          caught instanceof Error
            ? caught.message
            : "The checkout desk is unavailable.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [bookingId, isLoaded, isSignedIn]);

  useEffect(() => {
    if (!summary || summary.status !== "held") return;
    const timer = window.setInterval(() => {
      setSeconds(
        Math.max(
          0,
          Math.floor(
            (new Date(summary.expiresAt).getTime() - Date.now()) / 1000,
          ),
        ),
      );
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [summary]);

  const confirm = useCallback(async () => {
    if (!bookingId) return;
    if (fullName.trim().split(/\s+/).length < 2) {
      setError(
        "Enter the traveller’s full legal name (at least first and last name).",
      );
      window.requestAnimationFrame(() => {
        document.getElementById("checkout-name")?.focus();
      });
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const body = await confirmCheckout({
        bookingId,
        passenger: { fullName: fullName.trim() },
        paymentScenario: scenario,
      });
      if (body.status === "declined") setError(body.message);
      else setTicket(body.ticket);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Ticket confirmation failed.",
      );
    } finally {
      setSubmitting(false);
    }
  }, [bookingId, fullName, scenario]);

  return {
    summary,
    ticket,
    fullName,
    setFullName,
    scenario,
    setScenario,
    seconds,
    loading,
    submitting,
    error,
    confirm,
  };
}

export type AgentCheckoutController = ReturnType<typeof useAgentCheckout>;
