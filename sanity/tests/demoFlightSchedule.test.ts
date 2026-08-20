import { formatInTimeZone } from 'date-fns-tz'
import { describe, expect, it } from 'vitest'
import {
  DEMO_LAYOUT_REVISION,
  generateAircraftSeats,
} from '../scripts/aircraftLayout'
import {
  buildDemoFlightDocuments,
  DEMO_BASELINE_DOCUMENT_COUNTS,
  DEMO_FLIGHT_COUNT,
  DEMO_ROUTES,
  DEMO_SEED_DAY_COUNT,
  DEMO_TRACKED_DOCUMENT_COUNT,
} from '../scripts/demoFlightSchedule'
import { resolveQuotaSafeDemoSeedStartDate } from '../scripts/demoSeedWindow'

const flights = buildDemoFlightDocuments(resolveQuotaSafeDemoSeedStartDate(), {
  seats: generateAircraftSeats(),
  aircraftId: 'aircraft-template.demo-three-cabin-v1',
  farePolicyId: 'fare-policy.demo-v1',
  farePolicyRevision: 'demo-seat-fees-2026-08-v1',
  inventoryRevision: DEMO_LAYOUT_REVISION,
  openedForSaleAt: '2026-08-19T12:00:00.000Z',
})

describe('quota-safe demo flight schedule', () => {
  it('creates exactly four routes per day in one stable 30-day window', () => {
    expect(DEMO_ROUTES).toHaveLength(4)
    expect(flights).toHaveLength(DEMO_FLIGHT_COUNT)
    expect(new Set(flights.map((flight) => flight._id)).size).toBe(
      DEMO_FLIGHT_COUNT,
    )

    for (const route of DEMO_ROUTES) {
      expect(
        flights.filter(
          (flight) =>
            flight.origin._ref === route.originId &&
            flight.destination._ref === route.destinationId,
        ),
      ).toHaveLength(DEMO_SEED_DAY_COUNT)
    }

    expect(flights[0].departureLocalDate).toBe('2026-08-20')
    expect(flights.at(-1)?.departureLocalDate).toBe('2026-09-18')
    expect(flights.every((flight) => flight._type === 'flight')).toBe(true)
  })

  it('provides a 09:00 London-local LHR to Paris option two days after 2026-08-19', () => {
    const flight = flights.find(
      (candidate) => candidate._id === 'flight.demo.lhr-cdg.20260821',
    )

    expect(flight).toBeDefined()
    expect(flight?.flightNumber).toBe('SC201')
    expect(flight?.departureAt).toBe('2026-08-21T08:00:00.000Z')
    expect(flight?.departureLocalTime).toBe('09:00')
    expect(flight?.arrivalLocalTime).toBe('11:20')
    expect(
      formatInTimeZone(
        flight!.departureAt,
        'Europe/London',
        'yyyy-MM-dd HH:mm',
      ),
    ).toBe('2026-08-21 09:00')
    expect(
      formatInTimeZone(flight!.arrivalAt, 'Europe/Paris', 'yyyy-MM-dd HH:mm'),
    ).toBe('2026-08-21 11:20')
    expect(flight?.durationMinutes).toBe(80)
  })

  it('stores explicit cheapest-to-premium cabin fares and a full immutable seat snapshot', () => {
    const flight = flights.find(
      (candidate) => candidate._id === 'flight.demo.lhr-cdg.20260821',
    )!
    const fares = Object.fromEntries(
      flight.cabinFares.map((fare) => [fare.cabinClass, fare.baseFareMinor]),
    )

    expect(fares).toEqual({ first: 80_900, business: 40_900, economy: 15_900 })
    expect(flight.cabinFares.map((fare) => fare.remainingSeats)).toEqual([
      8, 20, 108,
    ])
    expect(flight.seatLayoutSnapshot).toHaveLength(136)
    expect(
      flight.seatLayoutSnapshot.filter((seat) => seat.position === 'window'),
    ).not.toHaveLength(0)
    expect(flight.inventoryRevision).toBe(DEMO_LAYOUT_REVISION)
  })

  it('projects a 135-document clean baseline with zero seat-state documents', () => {
    expect(DEMO_BASELINE_DOCUMENT_COUNTS).toEqual({
      airport: 5,
      aircraftTemplate: 1,
      cabinProduct: 3,
      farePolicy: 1,
      travelPolicy: 2,
      membershipBenefit: 2,
      flight: 120,
      seatState: 0,
      booking: 0,
      ticket: 0,
      agentContext: 1,
      insightConversation: 0,
    })
    expect(DEMO_TRACKED_DOCUMENT_COUNT).toBe(135)
  })
})
