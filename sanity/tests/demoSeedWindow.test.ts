import { describe, expect, it } from 'vitest'
import {
  DEFAULT_DEMO_SEED_START_DATE,
  demoSeedDates,
  resolveDemoSeedStartDate,
  resolveQuotaSafeDemoSeedStartDate,
} from '../scripts/demoSeedWindow'

describe('stable demo seed window', () => {
  it('always defaults to the already-deployed 2026-08-20 window', () => {
    expect(DEFAULT_DEMO_SEED_START_DATE).toBe('2026-08-20')
    expect(resolveDemoSeedStartDate().toISOString()).toBe(
      '2026-08-20T00:00:00.000Z',
    )
    const dates = demoSeedDates()
    expect(dates).toHaveLength(30)
    expect(dates[0]).toBe('2026-08-20')
    expect(dates.at(-1)).toBe('2026-09-18')
  })

  it('uses a different window only with an explicit valid override', () => {
    expect(demoSeedDates('2027-01-10')[0]).toBe('2027-01-10')
    expect(() => resolveDemoSeedStartDate('')).toThrow('YYYY-MM-DD')
    expect(() => resolveDemoSeedStartDate('2027-02-30')).toThrow(
      'real calendar date',
    )
  })

  it('pins the executable seed so reruns cannot accumulate another fixture window', () => {
    expect(resolveQuotaSafeDemoSeedStartDate().toISOString()).toBe(
      '2026-08-20T00:00:00.000Z',
    )
    expect(
      resolveQuotaSafeDemoSeedStartDate(
        DEFAULT_DEMO_SEED_START_DATE,
      ).toISOString(),
    ).toBe('2026-08-20T00:00:00.000Z')
    expect(() => resolveQuotaSafeDemoSeedStartDate('2027-01-10')).toThrow(
      'would accumulate a second fixture window',
    )
  })
})
