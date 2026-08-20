import { requireAuthenticatedUser } from "@/lib/auth";
import { confirmDemoBooking } from "@/lib/bookings";
import { toErrorResponse } from "@/lib/errors";
import { confirmDemoBookingInputSchema, readJson } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const input = confirmDemoBookingInputSchema.parse(await readJson(request));
    const result = await confirmDemoBooking({ input, userId: user.userId });
    return Response.json(result, { status: result.status === "declined" ? 402 : 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

