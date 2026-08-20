import { requireAuthenticatedUser } from "@/lib/auth";
import { toErrorResponse } from "@/lib/errors";
import { getTripsForUser } from "@/lib/trips";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    return Response.json(await getTripsForUser(user.userId));
  } catch (error) {
    return toErrorResponse(error);
  }
}

