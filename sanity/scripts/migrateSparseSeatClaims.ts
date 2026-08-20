import type { Mutation } from '@sanity/client'
import { getCliClient } from 'sanity/cli'
import { DEMO_LAYOUT_REVISION } from './aircraftLayout'
import {
  DEMO_FLIGHT_COUNT,
  DEMO_TRACKED_DOCUMENT_COUNT,
} from './demoFlightSchedule'
import {
  isSeededUnclaimedDemoSeatState,
  SYNTHETIC_DEMO_BOOKING_ID,
  type DemoSeatStateRecord,
} from './sparseSeatClaims'

type CabinClass = 'first' | 'business' | 'economy'

type DemoFlight = {
  _id: string
  _rev: string
  inventoryRevision?: string
  seatLayoutSnapshot?: Array<{ cabinClass?: CabinClass; blocked?: boolean }>
  cabinFares?: Array<{
    _key?: string
    cabinClass?: CabinClass
    remainingSeats?: number
  }>
}

const client = getCliClient({ apiVersion: '2026-08-01' }).withConfig({
  perspective: 'raw',
})
const { dataset, projectId } = client.config()

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function unblockedCabinCount(flight: DemoFlight, cabinClass: CabinClass) {
  return (flight.seatLayoutSnapshot ?? []).filter(
    (seat) => seat.cabinClass === cabinClass && seat.blocked !== true,
  ).length
}

function needsRemainingSeatReset(flight: DemoFlight) {
  return (['first', 'business', 'economy'] as const).some((cabinClass) => {
    const fare = flight.cabinFares?.find(
      (candidate) => candidate.cabinClass === cabinClass,
    )
    return fare?.remainingSeats !== unblockedCabinCount(flight, cabinClass)
  })
}

async function main() {
  assert(dataset && projectId, 'Sanity project and dataset are required.')

  const flights = await client.fetch<DemoFlight[]>(
    `*[_type == "flight" && _id in path("flight.demo.**")] | order(_id asc) {
      _id,
      _rev,
      inventoryRevision,
      seatLayoutSnapshot[]{cabinClass, blocked},
      cabinFares[]{_key, cabinClass, remainingSeats}
    }`,
  )
  assert(
    flights.length === DEMO_FLIGHT_COUNT,
    `Expected exactly ${DEMO_FLIGHT_COUNT} demo flights, found ${flights.length}.`,
  )

  for (const flight of flights) {
    assert(
      flight.inventoryRevision === DEMO_LAYOUT_REVISION,
      `${flight._id} is not on the approved A-D-G-K layout revision.`,
    )
    assert(
      flight.seatLayoutSnapshot?.length === 136,
      `${flight._id} does not contain a complete 136-seat snapshot.`,
    )
    assert(
      unblockedCabinCount(flight, 'first') === 8,
      `${flight._id} First count is not 8.`,
    )
    assert(
      unblockedCabinCount(flight, 'business') === 20,
      `${flight._id} Business count is not 20.`,
    )
    assert(
      unblockedCabinCount(flight, 'economy') === 108,
      `${flight._id} Economy count is not 108.`,
    )
  }

  const safety = await client.fetch<{
    bookings: number
    tickets: number
    heldSeatClaims: number
  }>(`{
    "bookings": count(*[_type == "booking"]),
    "tickets": count(*[_type == "ticket"]),
    "heldSeatClaims": count(*[_type == "seatState" && status == "held"])
  }`)
  assert(
    safety.bookings === 0,
    'Sparse-claim migration refused because a booking exists.',
  )
  assert(
    safety.tickets === 0,
    'Sparse-claim migration refused because a ticket exists.',
  )
  assert(
    safety.heldSeatClaims === 0,
    'Sparse-claim migration refused because a held seat claim exists.',
  )

  const flightIds = flights.map((flight) => flight._id)
  const demoStates = await client.fetch<DemoSeatStateRecord[]>(
    `*[_type == "seatState" && flightId in $flightIds]{
      _id,
      flightId,
      seatCode,
      status,
      holdExpiresAt,
      heldByBookingId,
      holdOwnerKey,
      bookingId
    }`,
    { flightIds },
  )
  const protectedClaims = demoStates.filter(
    (state) => !isSeededUnclaimedDemoSeatState(state),
  )
  assert(
    protectedClaims.length === 0,
    `Sparse-claim migration refused because ${protectedClaims.length} demo seat-state documents contain real or ambiguous claim data.`,
  )

  const deletableQuery = `*[
    _type == "seatState" &&
    flightId in $flightIds &&
    !defined(holdExpiresAt) &&
    !defined(heldByBookingId) &&
    !defined(holdOwnerKey) &&
    (
      (status in ["available", "blocked"] && !defined(bookingId)) ||
      (status == "booked" && bookingId == $syntheticBookingId)
    )
  ]`

  const mutations: Mutation[] = []
  if (demoStates.length > 0) {
    mutations.push({
      delete: {
        query: deletableQuery,
        params: { flightIds, syntheticBookingId: SYNTHETIC_DEMO_BOOKING_ID },
      },
    })
  }

  const flightsToReset = flights.filter(needsRemainingSeatReset)
  for (const flight of flightsToReset) {
    mutations.push({
      patch: client
        .patch(flight._id)
        .ifRevisionId(flight._rev)
        .set({
          'cabinFares[_key=="first"].remainingSeats': unblockedCabinCount(
            flight,
            'first',
          ),
          'cabinFares[_key=="business"].remainingSeats': unblockedCabinCount(
            flight,
            'business',
          ),
          'cabinFares[_key=="economy"].remainingSeats': unblockedCabinCount(
            flight,
            'economy',
          ),
        })
        .serialize(),
    })
  }

  if (mutations.length > 0) {
    await client.mutate(mutations, { visibility: 'sync' })
  }

  const final = await client.fetch<{
    demoSeatStates: number
    remainingDemoSyntheticStates: number
    unrelatedSeatStates: number
    allSeatStates: number
    remainingMismatches: number
  }>(
    `{
      "demoSeatStates": count(*[_type == "seatState" && flightId in $flightIds]),
      "remainingDemoSyntheticStates": count(*[
        _type == "seatState" &&
        flightId in $flightIds &&
        !defined(holdExpiresAt) &&
        !defined(heldByBookingId) &&
        !defined(holdOwnerKey) &&
        (
          (status in ["available", "blocked"] && !defined(bookingId)) ||
          (status == "booked" && bookingId == $syntheticBookingId)
        )
      ]),
      "unrelatedSeatStates": count(*[_type == "seatState" && !(flightId in $flightIds)]),
      "allSeatStates": count(*[_type == "seatState"]),
      "remainingMismatches": count(*[
        _type == "flight" &&
        _id in path("flight.demo.**") &&
        (
          cabinFares[_key == "first"][0].remainingSeats != count(seatLayoutSnapshot[cabinClass == "first" && blocked != true]) ||
          cabinFares[_key == "business"][0].remainingSeats != count(seatLayoutSnapshot[cabinClass == "business" && blocked != true]) ||
          cabinFares[_key == "economy"][0].remainingSeats != count(seatLayoutSnapshot[cabinClass == "economy" && blocked != true])
        )
      ])
    }`,
    { flightIds, syntheticBookingId: SYNTHETIC_DEMO_BOOKING_ID },
  )
  assert(
    final.remainingDemoSyntheticStates === 0,
    `${final.remainingDemoSyntheticStates} targeted synthetic demo seat states remain.`,
  )
  assert(
    final.remainingMismatches === 0,
    `${final.remainingMismatches} flights have stale remaining-seat baselines.`,
  )

  console.log(
    JSON.stringify(
      {
        projectId,
        dataset,
        removedDemoSeatStates: demoStates.length,
        resetFlightFareBaselines: flightsToReset.length,
        remainingDemoSeatClaims: final.demoSeatStates,
        preservedUnrelatedSeatClaims: final.unrelatedSeatStates,
        totalRemainingSeatClaims: final.allSeatStates,
        baselineTrackedDocumentsWithoutClaims: DEMO_TRACKED_DOCUMENT_COUNT,
        safety,
      },
      null,
      2,
    ),
  )
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error
      ? error.message
      : 'Unknown sparse-claim migration error'
  console.error(`Sparse-claim migration failed: ${message}`)
  process.exitCode = 1
})
