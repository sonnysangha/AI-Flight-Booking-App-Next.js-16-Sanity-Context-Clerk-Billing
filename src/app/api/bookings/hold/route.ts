import { requireAuthenticatedUser } from "@/lib/auth";
import { holdItinerary } from "@/lib/bookings";
import { toErrorResponse } from "@/lib/errors";
import { holdItineraryInputSchema, readJson } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const input = holdItineraryInputSchema.parse(await readJson(request));
    return Response.json(
      await holdItinerary({
        input,
        userId: user.userId,
        hasSeatSelectionDiscount: user.hasSeatSelectionDiscount,
      }),
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
