import { describe, expect, it } from 'vitest'
import { AppError } from '@family-hub/core'
import { entityMarkerKey } from './entity-marker-key'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const HH = `hh_${ULID}`

describe('entityMarkerKey', () => {
  it('builds the marker key of an event id in the calendar document', () => {
    expect(entityMarkerKey(HH, 'cal', `evt_${ULID}`)).toEqual({
      pk: `HH#${HH}`,
      sk: `ENT#cal#evt_${ULID}`,
    })
  })

  it('builds the marker key of an item id in a list document', () => {
    const listId = `lst_${ULID}`

    expect(entityMarkerKey(HH, listId, `itm_${ULID}`)).toEqual({
      pk: `HH#${HH}`,
      sk: `ENT#${listId}#itm_${ULID}`,
    })
  })

  it.each(['', 'cal#x', 'evt_short'])('throws VALIDATION_FAILED for the entity id %j', (id) => {
    expect(() => entityMarkerKey(HH, 'cal', id)).toThrow(AppError)
  })
})
