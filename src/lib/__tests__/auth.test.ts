import { beforeEach, describe, expect, it, vi } from "vitest";

const clerk = vi.hoisted(() => ({ auth: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: clerk.auth }));

import { requireAuthenticatedUser, requireProConciergeUser } from "@/lib/auth";

beforeEach(() => vi.clearAllMocks());

describe("resource-level Clerk authorization", () => {
  it("returns 401 for an anonymous API request", async () => {
    clerk.auth.mockResolvedValue({ isAuthenticated: false, userId: null, has: vi.fn() });
    await expect(requireAuthenticatedUser()).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      status: 401,
    });
  });

  it("returns 403 before concierge work for a signed-in non-Pro user", async () => {
    clerk.auth.mockResolvedValue({
      isAuthenticated: true,
      userId: "user_standard",
      has: vi.fn(() => false),
    });
    await expect(requireProConciergeUser()).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("derives both Pro capabilities from Clerk feature checks", async () => {
    const has = vi.fn(({ feature }: { feature: string }) =>
      ["ai_concierge", "seat_selection_discount"].includes(feature),
    );
    clerk.auth.mockResolvedValue({
      isAuthenticated: true,
      userId: "user_pro",
      has,
    });
    await expect(requireProConciergeUser()).resolves.toEqual({
      userId: "user_pro",
      hasSeatSelectionDiscount: true,
    });
    expect(has).toHaveBeenCalledWith({ feature: "ai_concierge" });
    expect(has).toHaveBeenCalledWith({ feature: "seat_selection_discount" });
  });
});
