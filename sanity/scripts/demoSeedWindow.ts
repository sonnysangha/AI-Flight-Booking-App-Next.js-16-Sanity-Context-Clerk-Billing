export const DEFAULT_DEMO_SEED_START_DATE = '2026-08-20'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function formatUtcDate(date: Date) {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addUtcDays(date: Date, days: number) {
  const result = new Date(date)
  result.setUTCDate(result.getUTCDate() + days)
  return result
}

export function resolveDemoSeedStartDate(explicitOverride?: string) {
  const dateString = explicitOverride ?? DEFAULT_DEMO_SEED_START_DATE
  if (!DATE_PATTERN.test(dateString))
    throw new Error('SEED_START_DATE must be YYYY-MM-DD.')

  const date = new Date(`${dateString}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || formatUtcDate(date) !== dateString) {
    throw new Error(
      'SEED_START_DATE must be a real calendar date in YYYY-MM-DD format.',
    )
  }
  return date
}

export function resolveQuotaSafeDemoSeedStartDate(explicitOverride?: string) {
  const date = resolveDemoSeedStartDate(explicitOverride)
  if (formatUtcDate(date) !== DEFAULT_DEMO_SEED_START_DATE) {
    throw new Error(
      `The quota-safe seed is pinned to ${DEFAULT_DEMO_SEED_START_DATE}; changing SEED_START_DATE would accumulate a second fixture window.`,
    )
  }
  return date
}

export function demoSeedDates(explicitOverride?: string) {
  const start = resolveDemoSeedStartDate(explicitOverride)
  return Array.from({ length: 30 }, (_, index) =>
    formatUtcDate(addUtcDays(start, index)),
  )
}
