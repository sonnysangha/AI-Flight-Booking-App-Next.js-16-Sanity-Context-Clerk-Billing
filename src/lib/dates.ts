import type { FlexibleDateOption, FlightOption } from "@/lib/types";

export function addCalendarDays(localDate: string, amount: number): string {
  const [year, month, day] = localDate.split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + amount, 12));
  return [
    result.getUTCFullYear(),
    String(result.getUTCMonth() + 1).padStart(2, "0"),
    String(result.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

export function flexibleDateRange(selectedDate: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addCalendarDays(selectedDate, index - 3));
}

export function buildFlexibleDates(
  selectedDate: string,
  flights: FlightOption[],
): FlexibleDateOption[] {
  return flexibleDateRange(selectedDate).map((date) => {
    const matches = flights.filter((flight) => flight.departureLocalDate === date);
    const fromFareMinor = matches.length
      ? Math.min(...matches.map((flight) => flight.baseFareMinor))
      : null;
    return {
      date,
      label: formatFlexibleDateLabel(date),
      flightCount: matches.length,
      fromFareMinor,
      selected: date === selectedDate,
    };
  });
}

export function formatFlexibleDateLabel(localDate: string): string {
  const [year, month, day] = localDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function departureMatchesTimeBand(
  departureAt: string,
  originTimezone: string,
  preferredTime?: "morning" | "afternoon" | "evening",
): boolean {
  if (!preferredTime) return true;
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: originTimezone,
    }).format(new Date(departureAt)),
  );
  if (preferredTime === "morning") return hour >= 5 && hour < 12;
  if (preferredTime === "afternoon") return hour >= 12 && hour < 18;
  return hour >= 18 || hour < 5;
}

export function ensureInboundAfterOutbound(outboundArrivalAt: string, inboundDepartureAt: string) {
  return new Date(inboundDepartureAt).getTime() > new Date(outboundArrivalAt).getTime();
}

