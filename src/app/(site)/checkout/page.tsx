import type { Metadata } from "next";
import { Suspense } from "react";
import { AgentCheckout } from "@/components/checkout/agent-checkout";
import { CheckoutLoadingState } from "@/components/checkout/checkout-content";
import styles from "@/components/checkout/checkout.module.css";

export const metadata: Metadata = {
  title: "Protected checkout",
  description: "Review your held flights, seats, fare, and demo payment.",
};

export default function CheckoutPage() {
  return (
    <main id="main-content" className={styles.page} data-checkout-page>
      <Suspense fallback={<CheckoutLoadingState />}>
        <AgentCheckout />
      </Suspense>
    </main>
  );
}
