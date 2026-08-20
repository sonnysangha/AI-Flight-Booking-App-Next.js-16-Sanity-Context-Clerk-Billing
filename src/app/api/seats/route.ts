import { requireAuthenticatedUser } from "@/lib/auth";
import { toErrorResponse } from "@/lib/errors";
import { getSeatMap } from "@/lib/seats";
import { seatOptionsQuerySchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireAuthenticatedUser();
    const url = new URL(request.url);
    const input = seatOptionsQuerySchema.pick({ flightId: true, cabinClass: true }).parse({
      flightId: url.searchParams.get("flightId"),
      cabinClass: url.searchParams.get("cabinClass"),
    });
    return Response.json(await getSeatMap(input.flightId, input.cabinClass));
  } catch (error) {
    return toErrorResponse(error);
  }
}

