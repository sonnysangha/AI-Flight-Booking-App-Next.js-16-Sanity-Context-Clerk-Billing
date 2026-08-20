import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <main id="main-content" className="auth-page">
      <div className="auth-page-copy">
        <span>Traveller access</span>
        <h1>Your flight desk starts here.</h1>
        <p>Create an account to hold seats, complete the demo booking, and keep every ticket private.</p>
      </div>
      <div className="auth-page-panel"><SignUp /></div>
    </main>
  );
}
