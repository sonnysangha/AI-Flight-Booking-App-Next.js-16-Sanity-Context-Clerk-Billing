import "server-only";

import { findTripsForUser } from "@/lib/sanity/repository";
import { ticketRecordToTripSummary } from "@/lib/bookings";
import type { TripsResponse } from "@/lib/types";

export async function getTripsForUser(userId: string): Promise<TripsResponse> {
  const tickets = await findTripsForUser(userId);
  return {
    trips: await Promise.all(
      tickets
        .filter((ticket) => ticket.ownerClerkUserId === userId)
        .map(ticketRecordToTripSummary),
    ),
  };
}
