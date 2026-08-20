export type CabinClass = 'first' | 'business' | 'economy'
type SeatPosition = 'window' | 'middle' | 'aisle' | 'center-suite'
type SeatProduct = 'standard' | 'extra-legroom' | 'lie-flat' | 'suite'

export type FlightDraft = {
  _id: string
  _rev?: string
  _type: 'flight'
  origin?: {_ref?: string}
  destination?: {_ref?: string}
  departureAt?: string
  arrivalAt?: string
  aircraft?: {_ref?: string}
  farePolicy?: {_ref?: string}
  salesStatus?: string
  operationalStatus?: string
  openedForSaleAt?: string
  cabinFares?: Array<{
    _key?: string
    _type?: string
    cabinClass?: CabinClass
    currency?: string
    baseFareMinor?: number
    capacity?: number
    remainingSeats?: number
    farePolicyRevision?: string
  }>
  [key: string]: unknown
}

export type AircraftSeatInput = {
  _key?: string
  _type?: string
  seatCode?: string
  cabinClass?: CabinClass
  row?: number
  column?: string
  position?: SeatPosition
  product?: SeatProduct
  accessible?: boolean
  blocked?: boolean
}

export type AircraftTemplateInput = {
  _id: string
  layoutStatus?: string
  layoutVersion?: string
  cabinSections?: Array<{
    order?: number
    cabinClass?: CabinClass
    rowStart?: number
    rowEnd?: number
    configuration?: string
    seats?: AircraftSeatInput[]
  }>
}

export type FarePolicyInput = {
  _id: string
  revision?: string
  currency?: string
  active?: boolean
  seatFeeRules?: Array<{
    cabinClass?: CabinClass
    position?: SeatPosition
    product?: SeatProduct
    feeMinor?: number
  }>
}

const EXPECTED_CABINS = [
  {
    cabinClass: 'first',
    order: 1,
    rows: [1, 2],
    letters: ['A', 'D', 'G', 'K'],
    configuration: '1-2-1',
  },
  {
    cabinClass: 'business',
    order: 2,
    rows: [3, 4, 5, 6, 7],
    letters: ['A', 'C', 'D', 'F'],
    configuration: '2-2',
  },
  {
    cabinClass: 'economy',
    order: 3,
    rows: Array.from({length: 18}, (_, index) => index + 8),
    letters: ['A', 'B', 'C', 'D', 'E', 'F'],
    configuration: '3-3',
  },
] as const

const cabinCount = (cabinClass: CabinClass) =>
  EXPECTED_CABINS.find((cabin) => cabin.cabinClass === cabinClass)!.rows.length *
  EXPECTED_CABINS.find((cabin) => cabin.cabinClass === cabinClass)!.letters.length

const requiredString = (value: unknown, label: string) => {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} is required.`)
  return value
}

const requiredInteger = (value: unknown, label: string) => {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new Error(`${label} must be a whole number.`)
  }
  return value
}

function validateAndFlattenAircraft(aircraft: AircraftTemplateInput) {
  if (aircraft.layoutStatus !== 'locked')
    throw new Error('The selected aircraft layout is not locked.')
  const inventoryRevision = requiredString(aircraft.layoutVersion, 'Aircraft layout version')
  const sections = [...(aircraft.cabinSections ?? [])].sort(
    (left, right) => (left.order ?? 99) - (right.order ?? 99),
  )
  if (sections.length !== 3)
    throw new Error('The aircraft must contain exactly three cabin sections.')

  const seats: Required<AircraftSeatInput>[] = []
  for (const expected of EXPECTED_CABINS) {
    const section = sections[expected.order - 1]
    if (
      section?.order !== expected.order ||
      section.cabinClass !== expected.cabinClass ||
      section.rowStart !== expected.rows[0] ||
      section.rowEnd !== expected.rows.at(-1) ||
      section.configuration !== expected.configuration
    ) {
      throw new Error(`The ${expected.cabinClass} cabin does not match the locked demo layout.`)
    }
    const actualSeats = section.seats ?? []
    const expectedCodes = expected.rows.flatMap((row) =>
      expected.letters.map((letter) => `${row}${letter}`),
    )
    const actualCodes = actualSeats.map((seat) => seat.seatCode).sort()
    if (JSON.stringify(actualCodes) !== JSON.stringify([...expectedCodes].sort())) {
      throw new Error(`The ${expected.cabinClass} seat codes do not match the locked demo layout.`)
    }
    for (const seat of actualSeats) {
      const seatCode = requiredString(seat.seatCode, 'Seat code')
      const row = requiredInteger(seat.row, `${seatCode} row`)
      const column = requiredString(seat.column, `${seatCode} column`)
      const position = requiredString(seat.position, `${seatCode} position`) as SeatPosition
      const product = requiredString(seat.product, `${seatCode} product`) as SeatProduct
      if (seat.cabinClass !== expected.cabinClass) {
        throw new Error(`${seatCode} does not belong to ${expected.cabinClass}.`)
      }
      seats.push({
        _key: seat._key ?? seatCode.toLowerCase(),
        _type: 'aircraftSeat',
        seatCode,
        cabinClass: expected.cabinClass,
        row,
        column,
        position,
        product,
        accessible: seat.accessible ?? false,
        blocked: seat.blocked ?? false,
      })
    }
  }
  if (seats.length !== 136 || new Set(seats.map((seat) => seat.seatCode)).size !== 136) {
    throw new Error('The aircraft must resolve to 136 unique seats.')
  }
  return {inventoryRevision, seats}
}

function resolveSeatFee(seat: Required<AircraftSeatInput>, policy: FarePolicyInput) {
  const matchingRule = policy.seatFeeRules?.find(
    (rule) =>
      rule.cabinClass === seat.cabinClass &&
      rule.position === seat.position &&
      rule.product === seat.product,
  )
  const feeMinor = requiredInteger(matchingRule?.feeMinor, `${seat.seatCode} seat fee`)
  if (feeMinor < 0) throw new Error(`${seat.seatCode} seat fee cannot be negative.`)
  return feeMinor
}

export async function prepareFlightOpening(options: {
  flight: FlightDraft
  aircraft: AircraftTemplateInput
  farePolicy: FarePolicyInput
  openedAt: string
}) {
  const {flight, aircraft, farePolicy, openedAt} = options
  if (flight.openedForSaleAt || flight.salesStatus === 'open') {
    throw new Error('This flight has already been opened for sale.')
  }
  if (flight.aircraft?._ref !== aircraft._id)
    throw new Error('The resolved aircraft does not match the flight.')
  if (flight.farePolicy?._ref !== farePolicy._id)
    throw new Error('The resolved fare policy does not match the flight.')
  if (flight.origin?._ref === flight.destination?._ref)
    throw new Error('Origin and destination must differ.')
  requiredString(flight.origin?._ref, 'Origin')
  requiredString(flight.destination?._ref, 'Destination')
  if (!['scheduled', 'delayed'].includes(flight.operationalStatus ?? '')) {
    throw new Error('Only a scheduled or delayed flight can open for sale.')
  }

  const departureAt = new Date(requiredString(flight.departureAt, 'Departure time'))
  const arrivalAt = new Date(requiredString(flight.arrivalAt, 'Arrival time'))
  if (!Number.isFinite(departureAt.getTime()) || !Number.isFinite(arrivalAt.getTime())) {
    throw new Error('Departure and arrival must be valid datetimes.')
  }
  const durationMinutes = Math.round((arrivalAt.getTime() - departureAt.getTime()) / 60000)
  if (durationMinutes <= 0) throw new Error('Arrival must be after departure.')

  if (!farePolicy.active) throw new Error('The selected fare policy is not active.')
  const farePolicyRevision = requiredString(farePolicy.revision, 'Fare-policy revision')
  const currency = requiredString(farePolicy.currency, 'Fare-policy currency')
  const {inventoryRevision, seats} = validateAndFlattenAircraft(aircraft)
  for (const seat of seats) resolveSeatFee(seat, farePolicy)
  const fares = flight.cabinFares ?? []
  if (fares.length !== 3 || new Set(fares.map((fare) => fare.cabinClass)).size !== 3) {
    throw new Error('Enter one fare for each of First, Business, and Economy.')
  }

  const cabinFares = (['first', 'business', 'economy'] as const).map((cabinClass) => {
    const fare = fares.find((candidate) => candidate.cabinClass === cabinClass)
    if (!fare) throw new Error(`The ${cabinClass} fare is missing.`)
    const baseFareMinor = requiredInteger(fare.baseFareMinor, `${cabinClass} base fare`)
    if (baseFareMinor < 0) throw new Error(`${cabinClass} base fare cannot be negative.`)
    if (fare.currency && fare.currency !== currency) {
      throw new Error(`${cabinClass} fare currency must match ${currency}.`)
    }
    const cabinSeats = seats.filter((seat) => seat.cabinClass === cabinClass)
    const remainingSeats = cabinSeats.filter((seat) => !seat.blocked).length
    return {
      _key: cabinClass,
      _type: 'flightCabinFare',
      cabinClass,
      currency,
      baseFareMinor,
      capacity: cabinCount(cabinClass),
      remainingSeats,
      farePolicyRevision,
    }
  })

  return {
    flightPatch: {
      salesStatus: 'open' as const,
      openedForSaleAt: openedAt,
      durationMinutes,
      seatLayoutSnapshot: seats,
      inventoryRevision,
      cabinFares,
    },
  }
}
