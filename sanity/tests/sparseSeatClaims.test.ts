import { describe, expect, it } from 'vitest'
import {
  isSeededUnclaimedDemoSeatState,
  sparseMigrationDisposition,
  SYNTHETIC_DEMO_BOOKING_ID,
} from '../scripts/sparseSeatClaims'

describe('sparse seat-claim cleanup safety', () => {
  it('accepts only synthetic dense-seed baseline states', () => {
    expect(
      isSeededUnclaimedDemoSeatState({ _id: 'available', status: 'available' }),
    ).toBe(true)
    expect(
      isSeededUnclaimedDemoSeatState({ _id: 'blocked', status: 'blocked' }),
    ).toBe(true)
    expect(
      isSeededUnclaimedDemoSeatState({
        _id: 'synthetic-booked',
        status: 'booked',
        bookingId: SYNTHETIC_DEMO_BOOKING_ID,
      }),
    ).toBe(true)
  })

  it('protects holds, real bookings, and ambiguous states from deletion', () => {
    expect(
      isSeededUnclaimedDemoSeatState({
        _id: 'held',
        status: 'held',
        holdExpiresAt: '2026-08-19T12:10:00Z',
      }),
    ).toBe(false)
    expect(
      isSeededUnclaimedDemoSeatState({
        _id: 'booked',
        status: 'booked',
        bookingId: 'booking.real',
      }),
    ).toBe(false)
    expect(
      isSeededUnclaimedDemoSeatState({
        _id: 'owner-key',
        status: 'available',
        holdOwnerKey: 'hashed-owner',
      }),
    ).toBe(false)
    expect(isSeededUnclaimedDemoSeatState({ _id: 'unknown' })).toBe(false)
  })

  it('preserves every seat claim outside the targeted demo flights', () => {
    const demoFlightIds = new Set(['flight.demo.dxb-lhr.20260820'])
    expect(
      sparseMigrationDisposition(
        {
          _id: 'seatState.unrelated',
          flightId: 'flight.editor-created',
          status: 'available',
        },
        demoFlightIds,
      ),
    ).toBe('preserve-unrelated')
    expect(
      sparseMigrationDisposition(
        {
          _id: 'seatState.demo-synthetic',
          flightId: 'flight.demo.dxb-lhr.20260820',
          status: 'available',
        },
        demoFlightIds,
      ),
    ).toBe('delete-demo-synthetic')
    expect(
      sparseMigrationDisposition(
        {
          _id: 'seatState.demo-real',
          flightId: 'flight.demo.dxb-lhr.20260820',
          status: 'booked',
          bookingId: 'booking.real',
        },
        demoFlightIds,
      ),
    ).toBe('protect-demo-claim')
  })
})
