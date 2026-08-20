import { toErrorResponse } from "@/lib/errors";
import { listUpcomingFlights } from "@/lib/search";
import { upcomingFlightsQuerySchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const input = upcomingFlightsQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams.entries()),
    );
    return Response.json(await listUpcomingFlights(input));
  } catch (error) {
    return toErrorResponse(error);
  }
}
