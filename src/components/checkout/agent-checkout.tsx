"use client";

import { useAuth } from "@clerk/nextjs";
import { useSearchParams } from "next/navigation";
import {
  CheckoutAlreadyConfirmedState,
  CheckoutEmptyState,
  CheckoutErrorState,
  CheckoutLoadingState,
  CheckoutReady,
  CheckoutSignInState,
  CheckoutTicketState,
} from "./checkout-content";
import { useAgentCheckout } from "./use-agent-checkout";

export function AgentCheckout() {
  const bookingId = useSearchParams().get("bookingId");
  const { isLoaded, isSignedIn } = useAuth();
  const controller = useAgentCheckout({ bookingId, isLoaded, isSignedIn });

  if (!bookingId) return <CheckoutEmptyState />;
  if (!isLoaded || (isSignedIn && controller.loading)) {
    return <CheckoutLoadingState />;
  }
  if (!isSignedIn) return <CheckoutSignInState />;
  if (controller.error && !controller.summary) {
    return <CheckoutErrorState message={controller.error} />;
  }
  if (controller.ticket) {
    return <CheckoutTicketState ticket={controller.ticket} />;
  }
  if (!controller.summary) return null;
  if (controller.summary.status === "confirmed") {
    return <CheckoutAlreadyConfirmedState summary={controller.summary} />;
  }

  return <CheckoutReady summary={controller.summary} controller={controller} />;
}
