import { describe, expect, it } from 'vitest'
import {
  changedReconciliationFields,
  isRevisionConflict,
} from '../scripts/seedReconciliation'

describe('seed reconciliation safety', () => {
  it('patches only the explicitly desired fields that changed', () => {
    const changed = changedReconciliationFields(
      {
        _id: 'flight.demo.lhr-cdg.20260821',
        _rev: 'revision-1',
        departureLocalTime: undefined,
        arrivalLocalTime: '11:20',
        seatLayoutSnapshot: [{ seatCode: '1A' }],
      },
      { departureLocalTime: '09:00', arrivalLocalTime: '11:20' },
    )

    expect(changed).toEqual({ departureLocalTime: '09:00' })
    expect(changed).not.toHaveProperty('seatLayoutSnapshot')
  })

  it('is idempotent once every desired value matches', () => {
    expect(
      changedReconciliationFields(
        {
          _id: 'flight.demo.lhr-cdg.20260821',
          _rev: 'revision-2',
          departureLocalTime: '09:00',
          arrivalLocalTime: '11:20',
        },
        { departureLocalTime: '09:00', arrivalLocalTime: '11:20' },
      ),
    ).toEqual({})
  })

  it('recognizes revision conflicts without swallowing unrelated failures', () => {
    expect(isRevisionConflict({ statusCode: 409 })).toBe(true)
    expect(isRevisionConflict({ response: { status: 409 } })).toBe(true)
    expect(isRevisionConflict({ statusCode: 401 })).toBe(false)
    expect(isRevisionConflict(new Error('network failure'))).toBe(false)
  })
})
