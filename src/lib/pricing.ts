import type {
  AircraftSeat,
  CabinClass,
  LockedQuote,
  QuoteBreakdown,
  SeatFeeRule,
  TripType,
} from "@/lib/types";
import { AppError } from "@/lib/errors";

export const PRO_SEAT_DISCOUNT_RATE = 0.2;

export function calculateQuote(input: {
  tripType?: TripType;
  cabinClass: CabinClass;
  outboundBaseFareMinor: number;
  inboundBaseFareMinor?: number;
  outboundSeatFeeMinor: number;
  inboundSeatFeeMinor?: number;
  hasSeatSelectionDiscount: boolean;
  proDiscountRate?: number;
}): QuoteBreakdown {
  const tripType = input.tripType ?? "round-trip";
  const inboundBaseFareMinor = tripType === "round-trip" ? input.inboundBaseFareMinor : null;
  const inboundSeatFeeMinor = tripType === "round-trip" ? input.inboundSeatFeeMinor : null;
  if (
    tripType === "round-trip" &&
    (inboundBaseFareMinor === undefined || inboundSeatFeeMinor === undefined)
  ) {
    throw new AppError("BAD_REQUEST", "Round-trip pricing requires both flight legs.", 400);
  }
  const baseFareMinor = input.outboundBaseFareMinor + (inboundBaseFareMinor ?? 0);
  const seatFeesBeforeDiscountMinor =
    input.outboundSeatFeeMinor + (inboundSeatFeeMinor ?? 0);
  const proDiscountRate = input.hasSeatSelectionDiscount
    ? input.proDiscountRate ?? PRO_SEAT_DISCOUNT_RATE
    : 0;
  if (!Number.isFinite(proDiscountRate) || proDiscountRate < 0 || proDiscountRate > 1) {
    throw new AppError(
      "CONFIGURATION_REQUIRED",
      "The active Pro seat discount must be between 0 and 1.",
      503,
    );
  }
  const proDiscountMinor = Math.round(seatFeesBeforeDiscountMinor * proDiscountRate);
  const seatFeesMinor = seatFeesBeforeDiscountMinor - proDiscountMinor;
  const outboundDiscountMinor = Math.min(
    input.outboundSeatFeeMinor,
    Math.round(input.outboundSeatFeeMinor * proDiscountRate),
  );
  const inboundDiscountMinor = proDiscountMinor - outboundDiscountMinor;
  const outboundSeatFeeAfterDiscountMinor =
    input.outboundSeatFeeMinor - outboundDiscountMinor;
  const outboundSegment = {
    _key: "outbound" as const,
    direction: "outbound" as const,
    baseFareMinor: input.outboundBaseFareMinor,
    seatFeeBeforeDiscountMinor: input.outboundSeatFeeMinor,
    proDiscountMinor: outboundDiscountMinor,
    seatFeeMinor: outboundSeatFeeAfterDiscountMinor,
    totalMinor: input.outboundBaseFareMinor + outboundSeatFeeAfterDiscountMinor,
  };
  const segments: QuoteBreakdown["segments"] =
    tripType === "round-trip"
      ? [
          outboundSegment,
          {
            _key: "inbound",
            direction: "inbound",
            baseFareMinor: inboundBaseFareMinor!,
            seatFeeBeforeDiscountMinor: inboundSeatFeeMinor!,
            proDiscountMinor: inboundDiscountMinor,
            seatFeeMinor: inboundSeatFeeMinor! - inboundDiscountMinor,
            totalMinor:
              inboundBaseFareMinor! + inboundSeatFeeMinor! - inboundDiscountMinor,
          },
        ]
      : [outboundSegment];
  return {
    tripType,
    currency: "USD",
    cabinClass: input.cabinClass,
    segments,
    outboundBaseFareMinor: input.outboundBaseFareMinor,
    inboundBaseFareMinor: inboundBaseFareMinor ?? null,
    baseFareMinor,
    outboundSeatFeeMinor: input.outboundSeatFeeMinor,
    inboundSeatFeeMinor: inboundSeatFeeMinor ?? null,
    seatFeesBeforeDiscountMinor,
    proDiscountRate,
    proDiscountMinor,
    seatFeesMinor,
    totalMinor: baseFareMinor + seatFeesMinor,
  };
}

export function lockQuote(
  breakdown: QuoteBreakdown,
  audit: {
    farePolicyRevision: string;
    outboundFlightRevision: string;
    inboundFlightRevision?: string;
    quotedAt: string;
    lockedUntil: string;
  },
): LockedQuote {
  return {
    ...breakdown,
    _type: "pricingQuote",
    proDiscountRatePercent: breakdown.proDiscountRate * 100,
    ...audit,
    inboundFlightRevision:
      breakdown.tripType === "round-trip" ? audit.inboundFlightRevision ?? null : null,
  };
}

export function seatFeeFromPolicy(
  seat: Pick<AircraftSeat, "cabinClass" | "position" | "product" | "seatCode">,
  rules: SeatFeeRule[],
): number {
  const rule = rules.find(
    (candidate) =>
      candidate.cabinClass === seat.cabinClass &&
      candidate.position === seat.position &&
      candidate.product === seat.product,
  );
  if (!rule) {
    throw new AppError(
      "CONFIGURATION_REQUIRED",
      `The active fare policy has no seat-fee rule for ${seat.seatCode}.`,
      503,
    );
  }
  if (!Number.isSafeInteger(rule.feeMinor) || rule.feeMinor < 0) {
    throw new AppError(
      "CONFIGURATION_REQUIRED",
      `The active fare policy has an invalid seat fee for ${seat.seatCode}.`,
      503,
    );
  }
  return rule.feeMinor;
}
