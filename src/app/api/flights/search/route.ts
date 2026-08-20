import { toErrorResponse } from "@/lib/errors";
import { searchItineraries } from "@/lib/search";
import { flightSearchInputSchema, readJson } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const input = flightSearchInputSchema.parse(await readJson(request));
    return Response.json(await searchItineraries(input));
  } catch (error) {
    return toErrorResponse(error);
  }
}
