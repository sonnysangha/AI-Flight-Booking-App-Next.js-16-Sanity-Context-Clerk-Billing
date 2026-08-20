import { createHash } from 'node:crypto'

export type CabinClass = 'first' | 'business' | 'economy'
export type SeatPosition = 'window' | 'middle' | 'aisle' | 'center-suite'
export type SeatProduct = 'standard' | 'extra-legroom' | 'lie-flat' | 'suite'
export type AircraftSeat = {
  _key: string
  _type: 'aircraftSeat'
  seatCode: string
  cabinClass: CabinClass
  row: number
  column: string
  position: SeatPosition
  product: SeatProduct
  accessible: boolean
  blocked: boolean
}

export type AircraftCabinSection = {
  _key: string
  _type: 'aircraftCabinSection'
  order: number
  cabinClass: CabinClass
  cabinProduct: { _type: 'reference'; _ref: string }
  rowStart: number
  rowEnd: number
  configuration: string
  expectedSeatCount: number
  seats: AircraftSeat[]
}

export const DEMO_LAYOUT_REVISION = 'fixed-three-cabin-v2-adgk'

const makeSeat = (
  row: number,
  column: string,
  cabinClass: CabinClass,
  position: SeatPosition,
  product: SeatProduct,
  accessible = false,
): AircraftSeat => ({
  _key: `${row}${column}`.toLowerCase(),
  _type: 'aircraftSeat',
  seatCode: `${row}${column}`,
  cabinClass,
  row,
  column,
  position,
  product,
  accessible,
  blocked: false,
})

export function generateAircraftSeats(): AircraftSeat[] {
  const seats: AircraftSeat[] = []

  for (let row = 1; row <= 2; row += 1) {
    seats.push(
      makeSeat(row, 'A', 'first', 'window', 'suite'),
      makeSeat(row, 'D', 'first', 'center-suite', 'suite'),
      makeSeat(row, 'G', 'first', 'center-suite', 'suite'),
      makeSeat(row, 'K', 'first', 'window', 'suite'),
    )
  }

  for (let row = 3; row <= 7; row += 1) {
    seats.push(
      makeSeat(row, 'A', 'business', 'window', 'lie-flat'),
      makeSeat(row, 'C', 'business', 'aisle', 'standard', row === 3),
      makeSeat(row, 'D', 'business', 'aisle', 'standard', row === 3),
      makeSeat(row, 'F', 'business', 'window', 'lie-flat'),
    )
  }

  for (let row = 8; row <= 25; row += 1) {
    const product: SeatProduct = row === 8 ? 'extra-legroom' : 'standard'
    seats.push(
      makeSeat(row, 'A', 'economy', 'window', product),
      makeSeat(row, 'B', 'economy', 'middle', product),
      makeSeat(row, 'C', 'economy', 'aisle', product, row === 8),
      makeSeat(row, 'D', 'economy', 'aisle', product, row === 8),
      makeSeat(row, 'E', 'economy', 'middle', product),
      makeSeat(row, 'F', 'economy', 'window', product),
    )
  }

  return seats
}

export function generateCabinSections(): AircraftCabinSection[] {
  const seats = generateAircraftSeats()
  const section = (
    cabinClass: CabinClass,
    order: number,
    rowStart: number,
    rowEnd: number,
    configuration: string,
    cabinProductId: string,
  ): AircraftCabinSection => {
    const cabinSeats = seats.filter((seat) => seat.cabinClass === cabinClass)
    return {
      _key: cabinClass,
      _type: 'aircraftCabinSection',
      order,
      cabinClass,
      cabinProduct: { _type: 'reference', _ref: cabinProductId },
      rowStart,
      rowEnd,
      configuration,
      expectedSeatCount: cabinSeats.length,
      seats: cabinSeats,
    }
  }

  return [
    section('first', 1, 1, 2, '1-2-1', 'cabin-product.first'),
    section('business', 2, 3, 7, '2-2', 'cabin-product.business'),
    section('economy', 3, 8, 25, '3-3', 'cabin-product.economy'),
  ]
}

export function seatFeeMinor(
  seat: Pick<AircraftSeat, 'cabinClass' | 'position' | 'product'>,
) {
  if (seat.cabinClass === 'first')
    return seat.position === 'center-suite' ? 3500 : 4500
  if (seat.cabinClass === 'business')
    return seat.position === 'window' ? 3000 : 2000
  if (seat.product === 'extra-legroom') return 2500
  if (seat.position === 'window') return 1200
  if (seat.position === 'aisle') return 1000
  return 500
}

export function seatStateDocumentId(flightId: string, seatCode: string) {
  const digest = createHash('sha256')
    .update(`${flightId}:${seatCode.toUpperCase()}`)
    .digest('hex')
    .slice(0, 40)
  return `seatState.${digest}`
}
