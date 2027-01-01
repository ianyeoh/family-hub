import { describe, expect, it } from 'vitest'
import { InvalidEntityIdError } from '../ids/invalid-entity-id-error'
import { toConnectionId, isConnectionId } from './connection-id'
import { isEventId, isListItemId, toEventId, toListItemId } from './event-id'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'

describe('event, list item and connection ids', () => {
  it('recognises each id by its prefix', () => {
    expect(isEventId(`evt_${ULID}`)).toBe(true)
    expect(isListItemId(`itm_${ULID}`)).toBe(true)
    expect(isConnectionId(`con_${ULID}`)).toBe(true)
    expect(isEventId(`itm_${ULID}`)).toBe(false)
  })

  it('returns the value when it is valid', () => {
    expect(toEventId(`evt_${ULID}`)).toBe(`evt_${ULID}`)
    expect(toListItemId(`itm_${ULID}`)).toBe(`itm_${ULID}`)
    expect(toConnectionId(`con_${ULID}`)).toBe(`con_${ULID}`)
  })

  it('throws InvalidEntityIdError when the prefix is wrong', () => {
    expect(() => toEventId('x')).toThrow(InvalidEntityIdError)
    expect(() => toListItemId(`evt_${ULID}`)).toThrow(InvalidEntityIdError)
    expect(() => toConnectionId('x')).toThrow(InvalidEntityIdError)
  })
})
