import { describe, expect, it } from 'vitest'
import { toListItemId, type ListItemId } from '../domain/event-id'
import { buildListItem } from '../testing/build-list-item'
import { LIST_DOC_ID, openCopy } from '../testing/document-copies'

const LIST_LIMIT_BYTES = 1_000_000
const ITEMS = 500
const EDITS = 20_000

function itemIdAt(index: number): ListItemId {
  return toListItemId(`itm_${String(index).padStart(26, '0')}`)
}

describe('list document size', () => {
  it('stays under the list limit after many edits', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')
    for (let index = 0; index < ITEMS; index += 1) {
      doc.applyLocalChange({ kind: 'item.create', item: buildListItem({ id: itemIdAt(index) }) })
    }
    for (let edit = 0; edit < EDITS; edit += 1) {
      const itemId = itemIdAt(edit % ITEMS)
      doc.applyLocalChange({ kind: 'item.edit', itemId, fields: { title: `Item ${String(edit)}` } })
    }

    expect(doc.encodeState().length).toBeLessThan(LIST_LIMIT_BYTES)
    expect(doc.readListItems()).toHaveLength(ITEMS)
  })
})
