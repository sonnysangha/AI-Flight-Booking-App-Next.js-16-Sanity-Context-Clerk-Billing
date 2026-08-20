import { requireAuthenticatedUser } from "@/lib/auth";
import { getCheckoutSummary } from "@/lib/bookings";
import { toErrorResponse } from "@/lib/errors";
import { bookingIdSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const bookingId = bookingIdSchema.parse(new URL(request.url).searchParams.get("bookingId"));
    return Response.json(await getCheckoutSummary({ bookingId, userId: user.userId }));
  } catch (error) {
    return toErrorResponse(error);
  }
}
