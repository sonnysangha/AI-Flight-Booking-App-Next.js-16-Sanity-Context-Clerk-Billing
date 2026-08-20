import "server-only";

import { auth } from "@clerk/nextjs/server";

import { AppError } from "@/lib/errors";

export async function requireAuthenticatedUser(): Promise<{
  userId: string;
  hasSeatSelectionDiscount: boolean;
  hasAiConcierge: boolean;
}> {
  const authentication = await auth();
  if (!authentication.isAuthenticated || !authentication.userId) {
    throw new AppError("UNAUTHENTICATED", "Sign in to continue.", 401);
  }
  return {
    userId: authentication.userId,
    hasSeatSelectionDiscount: authentication.has({ feature: "seat_selection_discount" }),
    hasAiConcierge: authentication.has({ feature: "ai_concierge" }),
  };
}

export async function requireProConciergeUser(): Promise<{
  userId: string;
  hasSeatSelectionDiscount: boolean;
}> {
  const user = await requireAuthenticatedUser();
  if (!user.hasAiConcierge) {
    throw new AppError(
      "FORBIDDEN",
      "The AI flight concierge is available to Pro members.",
      403,
    );
  }
  return {
    userId: user.userId,
    hasSeatSelectionDiscount: user.hasSeatSelectionDiscount,
  };
}

