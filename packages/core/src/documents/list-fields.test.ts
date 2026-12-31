import { describe, expect, it } from 'vitest'
import { toListItemId } from '../domain/event-id'
import { buildListItem } from '../testing/build-list-item'
import { LIST_DOC_ID, MEMBER_A, openCopy } from '../testing/document-copies'

const itemId = buildListItem().id

describe('list fields', () => {
  it('edits done, doneBy and doneAt', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')
    doc.applyLocalChange({ kind: 'item.create', item: buildListItem() })

    doc.applyLocalChange({
      kind: 'item.edit',
      itemId,
      fields: { done: true, doneBy: MEMBER_A, doneAt: '2026-02-02T00:00:00.000Z', notes: '2 L' },
    })

    expect(doc.readListItems()[0]).toMatchObject({
      done: true,
      doneBy: MEMBER_A,
      doneAt: '2026-02-02T00:00:00.000Z',
      notes: '2 L',
    })
  })

  it('sorts by order and then by id', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')
    const ids = ['C', 'B', 'A'].map((suffix) =>
      toListItemId(`itm_01HZX3K9M2Q7R8S5T6V0W1XY2${suffix}`),
    )
    const orders = ['a1', 'a0', 'a0']
    ids.forEach((id, index) => {
      doc.applyLocalChange({
        kind: 'item.create',
        item: buildListItem({ id, order: orders[index] ?? '' }),
      })
    })

    expect(doc.readListItems().map((item) => item.id)).toEqual([ids[2], ids[1], ids[0]])
  })

  it('returns an empty update for an unknown item and keeps a duplicate create out', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')

    const unknown = doc.applyLocalChange({ kind: 'item.delete', itemId })
    doc.applyLocalChange({ kind: 'item.create', item: buildListItem() })
    const duplicate = doc.applyLocalChange({ kind: 'item.create', item: buildListItem() })

    expect([unknown.length, duplicate.length]).toEqual([0, 0])
    expect(doc.readListItems()).toHaveLength(1)
  })
})
