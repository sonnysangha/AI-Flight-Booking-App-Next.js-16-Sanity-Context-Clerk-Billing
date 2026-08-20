import "server-only";

import { hasSanityWriteCredentials, writeClient } from "@/lib/sanity/client";

export const ABANDONED_BOOKING_RETENTION_MS = 24 * 60 * 60 * 1_000;
export const ABANDONED_BOOKING_CLEANUP_BATCH = 25;

const ABANDONED_BOOKINGS_QUERY = /* groq */ `
  *[
    _type == "booking" &&
    status in ["held", "expired"] &&
    paymentState in ["pending", "declined"] &&
    !defined(ticket) &&
    holdExpiresAt <= $cutoff
  ] | order(holdExpiresAt asc)[0...25]{_id, _rev}
`;

const DELETE_ABANDONED_BOOKING_QUERY = /* groq */ `
  *[
    _id == $id &&
    _rev == $revision &&
    _type == "booking" &&
    status in ["held", "expired"] &&
    paymentState in ["pending", "declined"] &&
    !defined(ticket) &&
    holdExpiresAt <= $cutoff
  ]._id
`;

type CleanupCandidate = { _id: string; _rev: string };

/**
 * Best-effort quota hygiene. Availability never depends on this cleanup: expired
 * sparse seat claims remain reusable and are intentionally left in place.
 */
export async function cleanupAbandonedBookings(now: Date): Promise<number> {
  if (!hasSanityWriteCredentials()) return 0;
  const cutoff = new Date(now.getTime() - ABANDONED_BOOKING_RETENTION_MS).toISOString();
  try {
    const candidates = await writeClient.fetch<CleanupCandidate[]>(ABANDONED_BOOKINGS_QUERY, {
      cutoff,
    });
    if (!Array.isArray(candidates) || candidates.length === 0) return 0;
    const validCandidates = candidates
      .filter(
        (candidate) =>
          typeof candidate?._id === "string" && typeof candidate?._rev === "string",
      )
      .slice(0, ABANDONED_BOOKING_CLEANUP_BATCH);
    if (!validCandidates.length) return 0;

    await writeClient.mutate(
      validCandidates.map((candidate) => ({
        delete: {
          query: DELETE_ABANDONED_BOOKING_QUERY,
          params: {
            id: candidate._id,
            revision: candidate._rev,
            cutoff,
          },
        },
      })),
      { visibility: "async" },
    );
    return validCandidates.length;
  } catch (error) {
    console.warn("Skipped abandoned booking cleanup", error);
    return 0;
  }
}
