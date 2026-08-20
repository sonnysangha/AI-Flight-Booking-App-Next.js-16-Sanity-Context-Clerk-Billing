"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckIcon, SparkIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function ProSuccess() {
  const { isLoaded, isSignedIn, getToken, has } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<"refreshing" | "ready" | "error">("refreshing");

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) { router.replace("/pro"); return; }
    let active = true;
    let redirectTimer: number | undefined;
    void getToken({ skipCache: true }).then(() => { if (!active) return; router.refresh(); setState("ready"); redirectTimer = window.setTimeout(() => router.replace("/#concierge"), 2_500); }).catch(() => { if (active) setState("error"); });
    return () => { active = false; if (redirectTimer) window.clearTimeout(redirectTimer); };
  }, [getToken, isLoaded, isSignedIn, router]);

  const entitled = Boolean(has?.({ feature: "ai_concierge" }));
  return <div className="pro-success-card" role="status" aria-live="polite" aria-atomic="true"><div className={state === "error" ? "confirmation-mark success-error" : "confirmation-mark"}>{state === "refreshing" ? <SparkIcon /> : <CheckIcon />}</div><Badge>{state === "refreshing" ? "REFRESHING MEMBERSHIP" : "PRO ACTIVATED"}</Badge><h1>{state === "error" ? "One more refresh." : "Welcome to the private desk."}</h1><p>{state === "refreshing" ? "Clerk is issuing a fresh session token so your concierge and seat discount unlock immediately." : entitled ? "Your AI concierge and 20% seat-selection discount are ready." : "Your checkout completed. Clerk may take a few seconds to expose the new entitlement."}</p>{state === "error" ? <Button type="button" onClick={() => window.location.reload()}>Refresh session</Button> : <Button type="button" onClick={() => router.replace("/#concierge")} disabled={state === "refreshing"}>Open the concierge</Button>}</div>;
}
