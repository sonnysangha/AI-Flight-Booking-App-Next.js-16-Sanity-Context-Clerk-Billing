import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  mutate: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/sanity/client", () => ({
  hasSanityWriteCredentials: () => true,
  writeClient: {
    fetch: mocks.fetch,
    mutate: mocks.mutate,
  },
}));

import {
  ABANDONED_BOOKING_CLEANUP_BATCH,
  cleanupAbandonedBookings,
} from "@/lib/booking-retention";

const NOW = new Date("2026-09-02T12:00:00.000Z");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.mutate.mockResolvedValue({});
});

describe("abandoned booking retention", () => {
  it("deletes at most 25 expired unconfirmed bookings with revision-conditional queries", async () => {
    mocks.fetch.mockResolvedValue(
      Array.from({ length: 30 }, (_, index) => ({
        _id: `booking.${index}`,
        _rev: `rev-${index}`,
      })),
    );

    await expect(cleanupAbandonedBookings(NOW)).resolves.toBe(ABANDONED_BOOKING_CLEANUP_BATCH);

    expect(mocks.fetch).toHaveBeenCalledWith(expect.stringContaining('status in ["held", "expired"]'), {
      cutoff: "2026-09-01T12:00:00.000Z",
    });
    const [operations] = mocks.mutate.mock.calls[0];
    expect(operations).toHaveLength(25);
    expect(operations[0]).toEqual({
      delete: {
        query: expect.stringContaining("_rev == $revision"),
        params: {
          id: "booking.0",
          revision: "rev-0",
          cutoff: "2026-09-01T12:00:00.000Z",
        },
      },
    });
    expect(operations[0].delete.query).toContain('status in ["held", "expired"]');
    expect(operations[0].delete.query).toContain('paymentState in ["pending", "declined"]');
    expect(operations[0].delete.query).toContain("!defined(ticket)");
  });

  it("is best-effort and never blocks booking when cleanup fails", async () => {
    mocks.fetch.mockRejectedValue(new Error("temporary Sanity failure"));

    await expect(cleanupAbandonedBookings(NOW)).resolves.toBe(0);
    expect(mocks.mutate).not.toHaveBeenCalled();
  });
});
