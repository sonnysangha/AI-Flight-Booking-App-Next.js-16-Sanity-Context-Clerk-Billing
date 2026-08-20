import { describe, expect, it } from 'vitest'
import {
  generateAircraftSeats,
  generateCabinSections,
  seatFeeMinor,
  seatStateDocumentId,
} from '../scripts/aircraftLayout'

describe('fixed three-cabin aircraft', () => {
  it('renders First, Business, then Economy with exact rows and counts', () => {
    const sections = generateCabinSections()
    expect(sections.map((section) => section.cabinClass)).toEqual([
      'first',
      'business',
      'economy',
    ])
    expect(
      sections.map(
        ({ rowStart, rowEnd, configuration, expectedSeatCount }) => ({
          rowStart,
          rowEnd,
          configuration,
          expectedSeatCount,
        }),
      ),
    ).toEqual([
      { rowStart: 1, rowEnd: 2, configuration: '1-2-1', expectedSeatCount: 8 },
      { rowStart: 3, rowEnd: 7, configuration: '2-2', expectedSeatCount: 20 },
      { rowStart: 8, rowEnd: 25, configuration: '3-3', expectedSeatCount: 108 },
    ])
  })

  it('creates 136 unique seat labels ordered front-to-back', () => {
    const seats = generateAircraftSeats()
    expect(seats).toHaveLength(136)
    expect(new Set(seats.map((seat) => seat.seatCode)).size).toBe(136)
    expect(seats[0].seatCode).toBe('1A')
    expect(
      seats.filter((seat) => seat.row === 1).map((seat) => seat.seatCode),
    ).toEqual(['1A', '1D', '1G', '1K'])
    expect(seats.at(-1)?.seatCode).toBe('25F')
    expect(
      seats.every(
        (seat, index) => index === 0 || seat.row >= seats[index - 1].row,
      ),
    ).toBe(true)
  })

  it('maps all cabin seat products to the configured surcharges', () => {
    const seats = generateAircraftSeats()
    const byCode = new Map(seats.map((seat) => [seat.seatCode, seat]))
    expect(seatFeeMinor(byCode.get('1A')!)).toBe(4500)
    expect(seatFeeMinor(byCode.get('1D')!)).toBe(3500)
    expect(seatFeeMinor(byCode.get('1K')!)).toBe(4500)
    expect(seatFeeMinor(byCode.get('3A')!)).toBe(3000)
    expect(seatFeeMinor(byCode.get('3C')!)).toBe(2000)
    expect(seatFeeMinor(byCode.get('8B')!)).toBe(2500)
    expect(seatFeeMinor(byCode.get('12A')!)).toBe(1200)
    expect(seatFeeMinor(byCode.get('12C')!)).toBe(1000)
    expect(seatFeeMinor(byCode.get('12B')!)).toBe(500)
  })

  it('uses stable per-flight IDs for sparse hold and booking claims', () => {
    const flightId = 'flight.demo.dxb-lhr.20260820'
    const seat = generateAircraftSeats()[0]
    const id = seatStateDocumentId(flightId, seat.seatCode)
    expect(id).toMatch(/^seatState\.[a-f0-9]{40}$/)
    expect(seatStateDocumentId(flightId, '1a')).toBe(id)
  })
})
