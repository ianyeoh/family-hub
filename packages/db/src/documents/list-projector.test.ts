import {
  createSharedDocument,
  toHouseholdId,
  toListItemId,
  type SharedDocument,
} from '@family-hub/core'
import { buildListItem } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { listProjector, openItemCount } from './list-projector'

const LIST_ID = 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const householdId = toHouseholdId('hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z')

function openList(state?: Uint8Array): SharedDocument {
  return createSharedDocument({
    docId: LIST_ID,
    clock: { now: () => '2026-02-01T00:00:00.000Z' },
    actor: { memberId: null, clientId: 'cli_a' },
    ...(state === undefined ? {} : { state }),
  })
}

describe('F185 list projector', () => {
  it('counts items that are neither done nor deleted', () => {
    const doc = openList()
    doc.applyLocalChange({ kind: 'item.create', item: buildListItem() })
    doc.applyLocalChange({
      kind: 'item.create',
      item: buildListItem({ id: toListItemId('itm_01HZX3K9M2Q7R8S5T6V0W1XY2B'), done: true }),
    })

    expect(openItemCount(doc)).toBe(1)
  })

  it('writes the new count on the list item when the count changes', () => {
    const before = openList()
    const after = openList()
    const update = after.applyLocalChange({ kind: 'item.create', item: buildListItem() })

    const items = listProjector({ householdId, docId: LIST_ID, before, after, update })

    expect(items).toEqual([
      {
        Update: {
          Key: { pk: `HH#${householdId}`, sk: `LIST#${LIST_ID}` },
          UpdateExpression: 'SET openItemCount = :count',
          ConditionExpression: 'attribute_exists(pk)',
          ExpressionAttributeValues: { ':count': 1 },
        },
      },
    ])
  })

  it('writes nothing when the count is unchanged', () => {
    const before = openList()
    const after = openList()
    const update = after.applyLocalChange({
      kind: 'item.create',
      item: buildListItem({ done: true }),
    })

    expect(listProjector({ householdId, docId: LIST_ID, before, after, update })).toEqual([])
  })

  it('writes nothing for the calendar document', () => {
    const doc = openList()

    expect(
      listProjector({
        householdId,
        docId: 'cal',
        before: doc,
        after: doc,
        update: new Uint8Array(0),
      }),
    ).toEqual([])
  })
})
