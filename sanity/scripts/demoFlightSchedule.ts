import { formatInTimeZone, fromZonedTime } from 'date-fns-tz'
import type { AircraftSeat, CabinClass } from './aircraftLayout'
import { addUtcDays, formatUtcDate } from './demoSeedWindow'

type DemoRoute = {
  key: 'dxb-lhr' | 'lhr-dxb' | 'lhr-cdg' | 'cdg-lhr'
  flightNumber: 'SC101' | 'SC102' | 'SC201' | 'SC202'
  originIata: 'DXB' | 'LHR' | 'CDG'
  destinationIata: 'DXB' | 'LHR' | 'CDG'
  originId: 'airport.dxb' | 'airport.lhr' | 'airport.cdg'
  destinationId: 'airport.dxb' | 'airport.lhr' | 'airport.cdg'
  originTimezone: 'Asia/Dubai' | 'Europe/London' | 'Europe/Paris'
  destinationTimezone: 'Asia/Dubai' | 'Europe/London' | 'Europe/Paris'
  departureLocalTime: string
  durationMinutes: number
  fareBumpMinor: number
  baseFaresMinor: Record<CabinClass, number>
}

export type DemoFlightDocument = {
  _id: string
  _type: 'flight'
  sourceKey: string
  flightNumber: DemoRoute['flightNumber']
  origin: { _type: 'reference'; _ref: DemoRoute['originId'] }
  destination: { _type: 'reference'; _ref: DemoRoute['destinationId'] }
  departureAt: string
  arrivalAt: string
  durationMinutes: number
  departureLocalDate: string
  departureLocalTime: string
  arrivalLocalDate: string
  arrivalLocalTime: string
  aircraft: { _type: 'reference'; _ref: string }
  farePolicy: { _type: 'reference'; _ref: string }
  salesStatus: 'open'
  operationalStatus: 'scheduled' | 'delayed'
  cabinFares: Array<{
    _key: CabinClass
    _type: 'flightCabinFare'
    cabinClass: CabinClass
    currency: 'USD'
    baseFareMinor: number
    capacity: number
    remainingSeats: number
    farePolicyRevision: string
  }>
  seatLayoutSnapshot: AircraftSeat[]
  inventoryRevision: string
  openedForSaleAt: string
}

export type BuildDemoFlightOptions = {
  index: number
  route: DemoRoute
  localDate: string
  seats: AircraftSeat[]
  aircraftId: string
  farePolicyId: string
  farePolicyRevision: string
  inventoryRevision: string
  openedForSaleAt: string
}

export const DEMO_SEED_DAY_COUNT = 30

export const DEMO_ROUTES: readonly DemoRoute[] = [
  {
    key: 'dxb-lhr',
    flightNumber: 'SC101',
    originIata: 'DXB',
    destinationIata: 'LHR',
    originId: 'airport.dxb',
    destinationId: 'airport.lhr',
    originTimezone: 'Asia/Dubai',
    destinationTimezone: 'Europe/London',
    departureLocalTime: '09:00',
    durationMinutes: 480,
    fareBumpMinor: 0,
    baseFaresMinor: { first: 189_900, business: 94_900, economy: 28_900 },
  },
  {
    key: 'lhr-dxb',
    flightNumber: 'SC102',
    originIata: 'LHR',
    destinationIata: 'DXB',
    originId: 'airport.lhr',
    destinationId: 'airport.dxb',
    originTimezone: 'Europe/London',
    destinationTimezone: 'Asia/Dubai',
    departureLocalTime: '16:30',
    durationMinutes: 420,
    fareBumpMinor: 1_800,
    baseFaresMinor: { first: 189_900, business: 94_900, economy: 28_900 },
  },
  {
    key: 'lhr-cdg',
    flightNumber: 'SC201',
    originIata: 'LHR',
    destinationIata: 'CDG',
    originId: 'airport.lhr',
    destinationId: 'airport.cdg',
    originTimezone: 'Europe/London',
    destinationTimezone: 'Europe/Paris',
    departureLocalTime: '09:00',
    durationMinutes: 80,
    fareBumpMinor: 0,
    baseFaresMinor: { first: 74_900, business: 34_900, economy: 9_900 },
  },
  {
    key: 'cdg-lhr',
    flightNumber: 'SC202',
    originIata: 'CDG',
    destinationIata: 'LHR',
    originId: 'airport.cdg',
    destinationId: 'airport.lhr',
    originTimezone: 'Europe/Paris',
    destinationTimezone: 'Europe/London',
    departureLocalTime: '13:00',
    durationMinutes: 80,
    fareBumpMinor: 1_200,
    baseFaresMinor: { first: 74_900, business: 34_900, economy: 9_900 },
  },
]

export const DEMO_FLIGHTS_PER_DAY = DEMO_ROUTES.length
export const DEMO_FLIGHT_COUNT = DEMO_SEED_DAY_COUNT * DEMO_FLIGHTS_PER_DAY

export const DEMO_BASELINE_DOCUMENT_COUNTS = {
  airport: 5,
  aircraftTemplate: 1,
  cabinProduct: 3,
  farePolicy: 1,
  travelPolicy: 2,
  membershipBenefit: 2,
  flight: DEMO_FLIGHT_COUNT,
  seatState: 0,
  booking: 0,
  ticket: 0,
  agentContext: 1,
  insightConversation: 0,
} as const

export const DEMO_TRACKED_DOCUMENT_COUNT = Object.values(
  DEMO_BASELINE_DOCUMENT_COUNTS,
).reduce((total, count) => total + count, 0)

const ref = <ReferenceId extends string>(_ref: ReferenceId) => ({
  _type: 'reference' as const,
  _ref,
})

const capacityFor = (seats: AircraftSeat[], cabinClass: CabinClass) =>
  seats.filter((seat) => seat.cabinClass === cabinClass && !seat.blocked).length

export function buildDemoFlight(
  options: BuildDemoFlightOptions,
): DemoFlightDocument {
  const {
    index,
    route,
    localDate,
    seats,
    aircraftId,
    farePolicyId,
    farePolicyRevision,
    inventoryRevision,
    openedForSaleAt,
  } = options
  const departureAt = fromZonedTime(
    `${localDate}T${route.departureLocalTime}:00`,
    route.originTimezone,
  )
  const arrivalAt = new Date(
    departureAt.getTime() + route.durationMinutes * 60_000,
  )
  const weekday = new Date(`${localDate}T12:00:00Z`).getUTCDay()
  const demandBumpMinor =
    weekday === 5 || weekday === 6 ? 6_000 : (index % 4) * 1_500
  const fare = (cabinClass: CabinClass) => {
    const capacity = capacityFor(seats, cabinClass)
    return {
      _key: cabinClass,
      _type: 'flightCabinFare' as const,
      cabinClass,
      currency: 'USD' as const,
      baseFareMinor:
        route.baseFaresMinor[cabinClass] +
        demandBumpMinor +
        route.fareBumpMinor,
      capacity,
      remainingSeats: capacity,
      farePolicyRevision,
    }
  }

  return {
    _id: `flight.demo.${route.key}.${localDate.replaceAll('-', '')}`,
    _type: 'flight',
    sourceKey: `DEMO-${route.originIata}-${route.destinationIata}-${localDate}`,
    flightNumber: route.flightNumber,
    origin: ref(route.originId),
    destination: ref(route.destinationId),
    departureAt: departureAt.toISOString(),
    arrivalAt: arrivalAt.toISOString(),
    durationMinutes: route.durationMinutes,
    departureLocalDate: localDate,
    departureLocalTime: formatInTimeZone(
      departureAt,
      route.originTimezone,
      'HH:mm',
    ),
    arrivalLocalDate: formatInTimeZone(
      arrivalAt,
      route.destinationTimezone,
      'yyyy-MM-dd',
    ),
    arrivalLocalTime: formatInTimeZone(
      arrivalAt,
      route.destinationTimezone,
      'HH:mm',
    ),
    aircraft: ref(aircraftId),
    farePolicy: ref(farePolicyId),
    salesStatus: 'open',
    operationalStatus: index % 17 === 0 ? 'delayed' : 'scheduled',
    cabinFares: [fare('first'), fare('business'), fare('economy')],
    seatLayoutSnapshot: seats.map((seat) => ({ ...seat })),
    inventoryRevision,
    openedForSaleAt,
  }
}

export function buildDemoFlightDocuments(
  startDate: Date,
  options: Omit<BuildDemoFlightOptions, 'index' | 'route' | 'localDate'>,
): DemoFlightDocument[] {
  return Array.from({ length: DEMO_SEED_DAY_COUNT }, (_, index) => {
    const localDate = formatUtcDate(addUtcDays(startDate, index))
    return DEMO_ROUTES.map((route) =>
      buildDemoFlight({
        ...options,
        index,
        route,
        localDate,
      }),
    )
  }).flat()
}
