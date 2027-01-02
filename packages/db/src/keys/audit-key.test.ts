import { AppError } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { auditKey } from './audit-key'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const LIST = 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const AT = '2026-02-01T10:20:30.456Z'

describe('F78 auditKey', () => {
  it.each([
    ['cal', 7, 0, `AUDIT#${AT}#cal#000000000007#000000000000`],
    [LIST, 123, 2, `AUDIT#${AT}#${LIST}#000000000123#000000000002`],
  ])('builds the audit key for %s seq %i change %i', (docId, seq, n, sk) => {
    expect(auditKey(HH, AT, docId, seq, n)).toEqual({ pk: `HH#${HH}`, sk })
  })

  it.each([
    ['2026-02-01', 'cal', 1, 0],
    [AT, 'events', 1, 0],
    [AT, 'cal', -1, 0],
    [AT, 'cal', 1, 1_000_000_000_000],
    [AT, 'cal', 1, 0.5],
  ])('throws VALIDATION_FAILED for at %j, doc %j, seq %j, change %j', (at, docId, seq, n) => {
    expect(() => auditKey(HH, at, docId, seq, n)).toThrow(AppError)
  })
})
