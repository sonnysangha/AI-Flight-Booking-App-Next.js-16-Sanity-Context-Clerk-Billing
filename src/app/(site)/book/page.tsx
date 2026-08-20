import type { Metadata } from "next";
import { FlightBookingApp } from "@/components/booking/flight-booking-app";

export const metadata: Metadata = {
  title: "Book a flight",
  description:
    "Search one-way or round-trip cabin fares, then choose your exact seats.",
};

export default function BookPage() {
  return (
    <main className="booking-page" id="main-content">
      <FlightBookingApp focused />
    </main>
  );
}
