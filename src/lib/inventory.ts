import { seatStateDocumentId } from "@/lib/ids";
import type { FlightRecord, SeatStateRecord } from "@/lib/records";
import { effectiveSeatAvailability } from "@/lib/seat-layout";

export function overlayLiveRemainingSeats(
  flights: FlightRecord[],
  claims: SeatStateRecord[],
  now: Date,
): FlightRecord[] {
  const claimsById = new Map(claims.map((claim) => [claim._id, claim]));
  return flights.map((flight) => ({
    ...flight,
    cabinFares: flight.cabinFares.map((fare) => ({
      ...fare,
      remainingSeats: flight.seatLayoutSnapshot.filter(
        (seat) =>
          seat.cabinClass === fare.cabinClass &&
          effectiveSeatAvailability(
            seat,
            claimsById.get(seatStateDocumentId(flight._id, seat.seatCode)) ?? null,
            now,
          ) === "available",
      ).length,
    })),
  }));
}
