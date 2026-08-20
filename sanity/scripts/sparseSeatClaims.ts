export const SYNTHETIC_DEMO_BOOKING_ID = 'historical-demo-inventory'

export type DemoSeatStateRecord = {
  _id: string
  flightId?: string
  seatCode?: string
  status?: string
  holdExpiresAt?: string
  heldByBookingId?: string
  holdOwnerKey?: string
  bookingId?: string
}

/**
 * Matches only the synthetic baseline documents created by the original dense-inventory seed.
 * Any real or ambiguous hold/booking metadata makes the document ineligible for deletion.
 */
export function isSeededUnclaimedDemoSeatState(state: DemoSeatStateRecord) {
  if (state.holdExpiresAt || state.heldByBookingId || state.holdOwnerKey)
    return false
  if (state.status === 'available' || state.status === 'blocked')
    return !state.bookingId
  return (
    state.status === 'booked' && state.bookingId === SYNTHETIC_DEMO_BOOKING_ID
  )
}

export type SparseMigrationDisposition =
  'delete-demo-synthetic' | 'protect-demo-claim' | 'preserve-unrelated'

export function sparseMigrationDisposition(
  state: DemoSeatStateRecord,
  demoFlightIds: ReadonlySet<string>,
): SparseMigrationDisposition {
  if (!state.flightId || !demoFlightIds.has(state.flightId))
    return 'preserve-unrelated'
  return isSeededUnclaimedDemoSeatState(state)
    ? 'delete-demo-synthetic'
    : 'protect-demo-claim'
}
