import { Show, SignInButton, UserProfile } from "@clerk/nextjs";
import type { Metadata } from "next";
import { SparkIcon, UserIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Account & billing" };

export default function AccountPage() {
  return (
    <main id="main-content">
      <section className="page-hero">
        <div className="page-hero-inner">
          <Badge><SparkIcon />Clerk account</Badge>
          <h1>Account & billing</h1>
          <p>Manage your identity, security, and AeroDesk Pro subscription in your protected profile.</p>
        </div>
      </section>
      <div className="page-content account-content">
        <Show
          when="signed-in"
          fallback={(
            <div className="auth-gate-page">
              <div className="auth-gate-card">
                <UserIcon />
                <Badge>Protected account</Badge>
                <h2>Sign in to continue.</h2>
                <p>Subscription changes and billing details stay inside your secure Clerk profile.</p>
                <SignInButton mode="modal"><Button type="button">Sign in</Button></SignInButton>
              </div>
            </div>
          )}
        >
          <div className="account-profile-shell"><UserProfile routing="hash" /></div>
        </Show>
      </div>
    </main>
  );
}
