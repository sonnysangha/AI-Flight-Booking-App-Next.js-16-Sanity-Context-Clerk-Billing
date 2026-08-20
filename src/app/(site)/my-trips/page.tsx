import type { Metadata } from "next";
import { TripsList } from "@/components/trips/trips-list";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "My Trips",
  description: "View your private AeroDesk one-way and round-trip tickets.",
};

export default function MyTripsPage() {
  return (
    <main id="main-content">
      <section className="page-hero">
        <div className="page-hero-inner">
          <Badge>Private tickets</Badge>
          <h1>My trips</h1>
          <p>Your confirmed round trips, with both flight segments, cabin, seats, and locked demo fare in one place.</p>
        </div>
      </section>
      <div className="page-content"><TripsList /></div>
    </main>
  );
}
