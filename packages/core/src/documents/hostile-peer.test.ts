import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { AppError } from '../errors/app-error'
import { buildListItem } from '../testing/build-list-item'
import { LIST_DOC_ID, deliver, openCopy } from '../testing/document-copies'

const itemId = buildListItem().id

function peerUpdate(edit: (items: Y.Map<unknown>) => void): Uint8Array {
  const raw = new Y.Doc()
  let captured: Uint8Array = new Uint8Array(0)
  raw.on('update', (update: Uint8Array) => {
    captured = update
  })
  raw.transact(() => {
    edit(raw.getMap('items'))
  })
  return captured
}

function goodEntry(): Y.Map<unknown> {
  const entry = new Y.Map<unknown>()
  entry.set('title', 'Milk')
  entry.set('createdBy', buildListItem().createdBy)
  return entry
}

describe('readListItems with a hostile peer', () => {
  it('skips an entry that has no createdBy', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')
    const update = peerUpdate((items) => {
      const entry = goodEntry()
      entry.delete('createdBy')
      items.set(itemId, entry)
    })

    deliver(doc, [update])

    expect(doc.readListItems()).toEqual([])
  })

  it('skips an entry whose value is not an object', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')
    const update = peerUpdate((items) => {
      items.set(itemId, 'text')
    })

    deliver(doc, [update])

    expect(doc.readListItems()).toEqual([])
  })

  it('keeps the good entries next to a bad one', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')
    const update = peerUpdate((items) => {
      items.set(itemId, goodEntry())
      items.set('itm_01HZX3K9M2Q7R8S5T6V0W1XY2B', 7)
    })

    deliver(doc, [update])

    expect(doc.readListItems().map((item) => item.id)).toEqual([itemId])
  })
})

describe('applyRemoteUpdate with undecodable bytes', () => {
  it('throws an AppError', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')

    expect(() => {
      doc.applyRemoteUpdate(new Uint8Array([255, 255, 255, 255, 9]))
    }).toThrow(AppError)
  })

  it('leaves the document readable', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')
    doc.applyLocalChange({ kind: 'item.create', item: buildListItem() })

    expect(() => {
      doc.applyRemoteUpdate(new Uint8Array([1, 2, 3]))
    }).toThrow(AppError)
    expect(doc.readListItems()).toHaveLength(1)
  })
})
