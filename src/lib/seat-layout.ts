import type {
  AircraftSeat,
  CabinClass,
  CabinSeatSection,
  SeatAvailability,
  SeatPosition,
  SeatProduct,
  SeatFeeRule,
  SeatView,
} from "@/lib/types";
import { AppError } from "@/lib/errors";

export const AIRCRAFT_CABIN_ORDER = ["first", "business", "economy"] as const;

export const DEMO_SEAT_FEE_RULES: SeatFeeRule[] = [
  { cabinClass: "economy", position: "middle", product: "standard", feeMinor: 500 },
  { cabinClass: "economy", position: "aisle", product: "standard", feeMinor: 1_000 },
  { cabinClass: "economy", position: "window", product: "standard", feeMinor: 1_200 },
  { cabinClass: "economy", position: "middle", product: "extra-legroom", feeMinor: 2_500 },
  { cabinClass: "economy", position: "aisle", product: "extra-legroom", feeMinor: 2_500 },
  { cabinClass: "economy", position: "window", product: "extra-legroom", feeMinor: 2_500 },
  { cabinClass: "business", position: "aisle", product: "standard", feeMinor: 2_000 },
  { cabinClass: "business", position: "window", product: "lie-flat", feeMinor: 3_000 },
  { cabinClass: "first", position: "center-suite", product: "suite", feeMinor: 3_500 },
  { cabinClass: "first", position: "window", product: "suite", feeMinor: 4_500 },
];

export const CABIN_PRESENTATION: Record<
  CabinClass,
  { name: string; description: string; accent: string; amenities: string[] }
> = {
  first: {
    name: "First Class",
    description: "Private suites at the front of the aircraft.",
    accent: "amber",
    amenities: ["Private suite", "Priority service", "Fine dining", "Two checked bags"],
  },
  business: {
    name: "Business Class",
    description: "A quiet premium cabin with lie-flat window seats.",
    accent: "cyan",
    amenities: ["Priority boarding", "Lounge access", "Premium dining", "Lie-flat window seats"],
  },
  economy: {
    name: "Economy",
    description: "Comfortable seating with optional extra legroom.",
    accent: "orange",
    amenities: ["Carry-on bag", "Meal service", "Seatback entertainment"],
  },
};

type SeatColumn = {
  column: string;
  position: SeatPosition;
  product: SeatProduct;
};

const FIRST_COLUMNS: SeatColumn[] = [
  { column: "A", position: "window", product: "suite" },
  { column: "D", position: "center-suite", product: "suite" },
  { column: "G", position: "center-suite", product: "suite" },
  { column: "K", position: "window", product: "suite" },
];

const BUSINESS_COLUMNS: SeatColumn[] = [
  { column: "A", position: "window", product: "lie-flat" },
  { column: "C", position: "aisle", product: "standard" },
  { column: "D", position: "aisle", product: "standard" },
  { column: "F", position: "window", product: "lie-flat" },
];

const ECONOMY_COLUMNS: Array<Omit<SeatColumn, "product">> = [
  { column: "A", position: "window" },
  { column: "B", position: "middle" },
  { column: "C", position: "aisle" },
  { column: "D", position: "aisle" },
  { column: "E", position: "middle" },
  { column: "F", position: "window" },
];

export function buildFixedAircraftLayout(): AircraftSeat[] {
  return [
    ...buildRows("first", 1, 2, FIRST_COLUMNS),
    ...buildRows("business", 3, 7, BUSINESS_COLUMNS),
    ...Array.from({ length: 18 }, (_, index) => index + 8).flatMap((row) =>
      ECONOMY_COLUMNS.map(({ column, position }) => ({
        seatCode: `${row}${column}`,
        cabinClass: "economy" as const,
        row,
        column,
        position,
        product: row === 8 ? ("extra-legroom" as const) : ("standard" as const),
        accessible: row === 8 && (column === "C" || column === "D"),
      })),
    ),
  ];
}

function buildRows(
  cabinClass: CabinClass,
  firstRow: number,
  lastRow: number,
  columns: SeatColumn[],
): AircraftSeat[] {
  return Array.from({ length: lastRow - firstRow + 1 }, (_, index) => firstRow + index).flatMap(
    (row) =>
      columns.map(({ column, position, product }) => ({
        seatCode: `${row}${column}`,
        cabinClass,
        row,
        column,
        position,
        product,
        accessible:
          cabinClass === "business" && row === 3 && (column === "C" || column === "D"),
      })),
  );
}

export function seatFeeMinor(seat: Pick<AircraftSeat, "cabinClass" | "position" | "product">) {
  return (
    DEMO_SEAT_FEE_RULES.find(
      (rule) =>
        rule.cabinClass === seat.cabinClass &&
        rule.position === seat.position &&
        rule.product === seat.product,
    )?.feeMinor ?? 0
  );
}

export function assertSeatInCabin(seat: Pick<AircraftSeat, "seatCode" | "cabinClass">, cabinClass: CabinClass) {
  if (seat.cabinClass !== cabinClass) {
    throw new AppError(
      "BAD_REQUEST",
      `Seat ${seat.seatCode} belongs to ${seat.cabinClass}, not ${cabinClass}.`,
      400,
    );
  }
}

export function effectiveSeatAvailability(
  seat: Pick<AircraftSeat, "blocked">,
  state:
    | {
        status: SeatAvailability;
        blocked?: boolean;
        holdExpiresAt?: string;
      }
    | null,
  now: Date,
): SeatAvailability {
  if (seat.blocked || state?.blocked || state?.status === "blocked") return "blocked";
  if (state?.status === "booked") return "booked";
  if (state?.status === "held" && !isExpiredHold(state.holdExpiresAt, now)) {
    return "held";
  }
  return "available";
}

/** Missing or malformed expiries fail closed; only a valid elapsed timestamp expires a hold. */
export function isExpiredHold(holdExpiresAt: string | undefined, now: Date): boolean {
  if (!holdExpiresAt) return false;
  const timestamp = Date.parse(holdExpiresAt);
  return Number.isFinite(timestamp) && timestamp <= now.getTime();
}

export function isActiveHold(holdExpiresAt: string | undefined, now: Date): boolean {
  if (!holdExpiresAt) return false;
  const timestamp = Date.parse(holdExpiresAt);
  return Number.isFinite(timestamp) && timestamp > now.getTime();
}

export function isSeatSelectable(
  seatCabin: CabinClass,
  selectedCabin: CabinClass,
  availability: SeatAvailability,
): boolean {
  return seatCabin === selectedCabin && availability === "available";
}

export function seatAriaLabel(seat: SeatView): string {
  const cabin = CABIN_PRESENTATION[seat.cabinClass].name;
  const dollars = `$${(seat.seatFeeMinor / 100).toFixed(0)}`;
  return `${seat.seatCode}, ${cabin} ${seat.position.replace("-", " ")}, ${seat.availability}, ${dollars}`;
}

export function buildCabinSections(options: {
  seats: SeatView[];
  selectedCabin: CabinClass;
  startingFares: Partial<Record<CabinClass, number>>;
}): CabinSeatSection[] {
  return AIRCRAFT_CABIN_ORDER.map((cabinClass) => {
    const seats = options.seats
      .filter((seat) => seat.cabinClass === cabinClass)
      .sort((left, right) => left.row - right.row || left.column.localeCompare(right.column));
    const presentation = CABIN_PRESENTATION[cabinClass];
    return {
      cabinClass,
      ...presentation,
      rows: [...new Set(seats.map((seat) => seat.row))],
      startingFareMinor: options.startingFares[cabinClass] ?? 0,
      remainingSeats: seats.filter((seat) => seat.available).length,
      selected: cabinClass === options.selectedCabin,
      seats,
    };
  });
}
