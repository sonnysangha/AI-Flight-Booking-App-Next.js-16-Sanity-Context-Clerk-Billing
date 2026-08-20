import { describe, expect, it } from 'vitest'
import {
  prepareFlightOpening,
  type AircraftTemplateInput,
  type FarePolicyInput,
  type FlightDraft,
} from '../actions/openFlightForSaleLogic'
import {
  DEMO_LAYOUT_REVISION,
  generateAircraftSeats,
  generateCabinSections,
  seatFeeMinor,
} from '../scripts/aircraftLayout'

const flightId = 'flight.editor-created-example'
const openedAt = '2026-08-19T12:00:00.000Z'

function aircraft(): AircraftTemplateInput {
  return {
    _id: 'aircraft-template.demo-three-cabin-v1',
    layoutStatus: 'locked',
    layoutVersion: DEMO_LAYOUT_REVISION,
    cabinSections: generateCabinSections(),
  }
}

function farePolicy(): FarePolicyInput {
  const uniqueRules = new Map<
    string,
    NonNullable<FarePolicyInput['seatFeeRules']>[number]
  >()
  for (const seat of generateAircraftSeats()) {
    const key = `${seat.cabinClass}:${seat.position}:${seat.product}`
    uniqueRules.set(key, {
      cabinClass: seat.cabinClass,
      position: seat.position,
      product: seat.product,
      feeMinor: seatFeeMinor(seat),
    })
  }
  return {
    _id: 'fare-policy.demo-v1',
    revision: 'demo-seat-fees-2026-08-v1',
    currency: 'USD',
    active: true,
    seatFeeRules: [...uniqueRules.values()],
  }
}

function flight(overrides: Partial<FlightDraft> = {}): FlightDraft {
  return {
    _id: `drafts.${flightId}`,
    _type: 'flight',
    origin: { _ref: 'airport.dxb' },
    destination: { _ref: 'airport.lhr' },
    departureAt: '2026-08-20T05:00:00.000Z',
    arrivalAt: '2026-08-20T13:00:00.000Z',
    aircraft: { _ref: 'aircraft-template.demo-three-cabin-v1' },
    farePolicy: { _ref: 'fare-policy.demo-v1' },
    salesStatus: 'draft',
    operationalStatus: 'scheduled',
    cabinFares: [
      {
        _key: 'first',
        cabinClass: 'first',
        currency: 'USD',
        baseFareMinor: 189900,
      },
      {
        _key: 'business',
        cabinClass: 'business',
        currency: 'USD',
        baseFareMinor: 94900,
      },
      {
        _key: 'economy',
        cabinClass: 'economy',
        currency: 'USD',
        baseFareMinor: 28900,
      },
    ],
    ...overrides,
  }
}

describe('Open for sale preparation', () => {
  it('prepares the immutable layout with an empty sparse-claim baseline', async () => {
    const prepared = await prepareFlightOpening({
      flight: flight(),
      aircraft: aircraft(),
      farePolicy: farePolicy(),
      openedAt,
    })

    expect(prepared.flightPatch.salesStatus).toBe('open')
    expect(prepared.flightPatch.openedForSaleAt).toBe(openedAt)
    expect(prepared.flightPatch.durationMinutes).toBe(480)
    expect(prepared.flightPatch.inventoryRevision).toBe(DEMO_LAYOUT_REVISION)
    expect(prepared.flightPatch.seatLayoutSnapshot).toHaveLength(136)
    expect(
      prepared.flightPatch.seatLayoutSnapshot
        .filter((seat) => seat.row === 1)
        .map((seat) => seat.seatCode),
    ).toEqual(['1A', '1D', '1G', '1K'])
    expect(prepared).not.toHaveProperty('seatStates')
    expect(
      prepared.flightPatch.cabinFares.map((fare) => fare.capacity),
    ).toEqual([8, 20, 108])
    expect(
      prepared.flightPatch.cabinFares.map((fare) => fare.remainingSeats),
    ).toEqual([8, 20, 108])
  })

  it('refuses a flight that was already opened', async () => {
    await expect(
      prepareFlightOpening({
        flight: flight({ salesStatus: 'open', openedForSaleAt: openedAt }),
        aircraft: aircraft(),
        farePolicy: farePolicy(),
        openedAt,
      }),
    ).rejects.toThrow('already been opened')
  })

  it('refuses an aircraft that does not use First Class A-D-G-K', async () => {
    const invalidAircraft = aircraft()
    invalidAircraft.cabinSections![0].seats![1].seatCode = '1C'
    await expect(
      prepareFlightOpening({
        flight: flight(),
        aircraft: invalidAircraft,
        farePolicy: farePolicy(),
        openedAt,
      }),
    ).rejects.toThrow('first seat codes')
  })

  it('refuses to open when an explicit cabin fare is missing', async () => {
    await expect(
      prepareFlightOpening({
        flight: flight({ cabinFares: flight().cabinFares?.slice(0, 2) }),
        aircraft: aircraft(),
        farePolicy: farePolicy(),
        openedAt,
      }),
    ).rejects.toThrow('one fare for each')
  })

  it('refuses to open when the fare policy cannot price every snapshot seat', async () => {
    const incompletePolicy = farePolicy()
    incompletePolicy.seatFeeRules = incompletePolicy.seatFeeRules?.filter(
      (rule) =>
        !(rule.cabinClass === 'first' && rule.position === 'center-suite'),
    )
    await expect(
      prepareFlightOpening({
        flight: flight(),
        aircraft: aircraft(),
        farePolicy: incompletePolicy,
        openedAt,
      }),
    ).rejects.toThrow('1D seat fee')
  })
})
