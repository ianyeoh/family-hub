import { createSharedDocument, toListItemId, toMemberId } from '@family-hub/core'
import { buildListItem } from '@family-hub/core/testing'
import { createDocumentStore } from '../documents/document-store'
import { createIndexedDbDocumentStorage } from '../documents/create-indexed-db-document-storage'

const DOC_ID = 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2L'
const clock = { now: (): string => new Date().toISOString() }
const actor = { memberId: toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2A'), clientId: 'cli_e2e' }

export async function openStoredList(count: number): Promise<{ items: number; millis: number }> {
  const storage = createIndexedDbDocumentStorage({ clock })
  const doc = createSharedDocument({ docId: DOC_ID, clock, actor })
  for (let index = 0; index < count; index += 1) {
    const id = toListItemId(`itm_${String(index).padStart(26, '0')}`)
    doc.applyLocalChange({
      kind: 'item.create',
      item: buildListItem({
        id,
        title: `Item ${String(index)}`,
        order: `a${String(index).padStart(4, '0')}`,
      }),
    })
  }
  await storage.commitRemote({ docId: DOC_ID, state: doc.encodeState(), seq: count })
  const started = performance.now()
  const store = createDocumentStore({ docId: DOC_ID, storage, clock, actor })
  await store.open()
  const millis = performance.now() - started
  return { items: store.getSnapshot().items.length, millis }
}
