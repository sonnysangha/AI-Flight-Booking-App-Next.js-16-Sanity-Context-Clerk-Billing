export type RevisionedDocument = {
  _id: string
  _rev: string
  [field: string]: unknown
}

function equalValue(current: unknown, desired: unknown) {
  if (Object.is(current, desired)) return true
  if (typeof current !== 'object' || current === null) return false
  if (typeof desired !== 'object' || desired === null) return false
  return JSON.stringify(current) === JSON.stringify(desired)
}

export function changedReconciliationFields(
  current: RevisionedDocument,
  desired: Record<string, unknown>,
) {
  return Object.fromEntries(
    Object.entries(desired).filter(
      ([field, desiredValue]) => !equalValue(current[field], desiredValue),
    ),
  )
}

export function isRevisionConflict(error: unknown) {
  if (!error || typeof error !== 'object') return false
  const candidate = error as {
    statusCode?: unknown
    response?: { statusCode?: unknown; status?: unknown }
  }
  return (
    candidate.statusCode === 409 ||
    candidate.response?.statusCode === 409 ||
    candidate.response?.status === 409
  )
}
