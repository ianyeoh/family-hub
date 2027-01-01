import { describe, expect, it } from 'vitest'
import { AppError, InvalidEntityIdError } from '@family-hub/core'
import { documentKey, documentTargetOf } from './document-key'
import { listKey } from './list-key'
import { originRangeKey } from './origin-range-key'
import { rateLimitKey } from './rate-limit-key'
import { updateKey } from './update-key'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const HH = `hh_${ULID}`
const LIST = `lst_${ULID}`
const MEMBER = `mem_${ULID}`

describe('documentTargetOf', () => {
  it.each(['cal', LIST])('reads the household and document ids of the key of %s', (docId) => {
    expect(documentTargetOf(documentKey(HH, docId))).toEqual({ householdId: HH, docId })
  })
})

describe('documentKey', () => {
  it.each([
    ['cal', 'DOC#cal'],
    [LIST, `DOC#${LIST}`],
  ])('builds the document meta key for %s', (docId, sk) => {
    expect(documentKey(HH, docId)).toEqual({ pk: `HH#${HH}`, sk })
  })

  it.each(['', 'events', `evt_${ULID}`, 'lst_short', 'cal#x'])(
    'throws VALIDATION_FAILED for the document id %j',
    (docId) => {
      expect(() => documentKey(HH, docId)).toThrow(AppError)
    },
  )

  it('throws InvalidEntityIdError for a member id given as household id', () => {
    expect(() => documentKey(MEMBER, 'cal')).toThrow(InvalidEntityIdError)
  })
})

describe('updateKey', () => {
  it.each([
    [1, 'UPD#cal#000000000001'],
    [123, 'UPD#cal#000000000123'],
    [999_999_999_999, 'UPD#cal#999999999999'],
  ])('pads sequence %i to 12 digits', (seq, sk) => {
    expect(updateKey(HH, 'cal', seq)).toEqual({ pk: `HH#${HH}`, sk })
  })

  it('builds the key of a list update', () => {
    expect(updateKey(HH, LIST, 7).sk).toBe(`UPD#${LIST}#000000000007`)
  })

  it.each([-1, 1.5, Number.NaN, 1_000_000_000_000])(
    'throws VALIDATION_FAILED for the sequence %s',
    (seq) => {
      expect(() => updateKey(HH, 'cal', seq)).toThrow(AppError)
    },
  )
})

describe('listKey', () => {
  it('builds the list metadata key', () => {
    expect(listKey(HH, LIST)).toEqual({ pk: `HH#${HH}`, sk: `LIST#${LIST}` })
  })

  it('throws InvalidEntityIdError for an event id given as list id', () => {
    expect(() => listKey(HH, `evt_${ULID}`)).toThrow(InvalidEntityIdError)
  })
})

describe('rateLimitKey', () => {
  it('builds the per principal per minute key', () => {
    expect(rateLimitKey(HH, MEMBER, '202601011230')).toEqual({
      pk: `HH#${HH}`,
      sk: `RATE#${MEMBER}#202601011230`,
    })
  })

  it.each(['2026-01-01T12:30', '20260101123', '', 'abcdefghijkl'])(
    'throws VALIDATION_FAILED for the minute %j',
    (minute) => {
      expect(() => rateLimitKey(HH, MEMBER, minute)).toThrow(AppError)
    },
  )

  it.each(['', 'has space', 'a#b'])('throws VALIDATION_FAILED for the principal %j', (id) => {
    expect(() => rateLimitKey(HH, id, '202601011230')).toThrow(AppError)
  })
})

describe('originRangeKey', () => {
  it('pads client and clock to 12 digits', () => {
    expect(originRangeKey(HH, 'cal', 4_000_000_000, 42)).toEqual({
      pk: `HH#${HH}`,
      sk: 'YR#cal#004000000000#000000000042',
    })
  })

  it('builds the key of a list range', () => {
    expect(originRangeKey(HH, LIST, 1, 0).sk).toBe(`YR#${LIST}#000000000001#000000000000`)
  })

  it.each([
    [-1, 0],
    [0, -1],
    [1.2, 0],
    [0, 1_000_000_000_000],
  ])('throws VALIDATION_FAILED for client %s and clock %s', (client, clock) => {
    expect(() => originRangeKey(HH, 'cal', client, clock)).toThrow(AppError)
  })
})
