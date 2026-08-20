import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main id="main-content" className="auth-page">
      <div className="auth-page-copy">
        <span>Traveller access</span>
        <h1>Welcome back.</h1>
        <p>Sign in to choose live seats, manage Pro, and open your private ticket file.</p>
      </div>
      <div className="auth-page-panel"><SignIn /></div>
    </main>
  );
}
