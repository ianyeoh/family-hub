import * as Y from 'yjs'
import { AppError } from '../errors/app-error'
import type { CalendarEvent } from '../domain/calendar-event'
import type { ListItemId } from '../domain/event-id'
import type { ListItem } from '../domain/list-item'
import type { DocumentChange } from './document-change'
import { compareText, type DocumentOps } from './document-ops'
import {
  assertEditable,
  insertEntry,
  liveEntry,
  markDeleted,
  setFields,
  type Stamper,
} from './entry-writer'
import { readItem } from './item-reader'
import { initListLayout } from './list-document-layout'

type Items = Y.Map<Y.Map<unknown>>

function createItem(items: Items, stamp: Stamper, item: ListItem): void {
  if (items.has(item.id)) return
  const entry = insertEntry(items, item.id, {
    title: item.title,
    done: item.done,
    doneBy: item.doneBy,
    doneAt: item.doneAt,
    order: item.order,
    notes: item.notes,
    createdBy: item.createdBy,
    createdAt: item.createdAt,
    deleted: false,
    deletedAt: null,
  })
  stamp(entry)
}

type ItemEdit = Extract<DocumentChange, { kind: 'item.edit' }>

function editItem(items: Items, stamp: Stamper, change: ItemEdit): void {
  assertEditable(change.fields)
  const entry = liveEntry(items, change.itemId)
  if (!entry) return
  setFields(entry, change.fields)
  stamp(entry)
}

function deleteItem(items: Items, stamp: Stamper, id: ListItemId): void {
  const entry = liveEntry(items, id)
  if (entry) markDeleted(entry, stamp)
}

function applyItemChange(items: Items, stamp: Stamper, change: DocumentChange): void {
  switch (change.kind) {
    case 'item.create':
      createItem(items, stamp, change.item)
      return
    case 'item.edit':
      editItem(items, stamp, change)
      return
    case 'item.delete':
      deleteItem(items, stamp, change.itemId)
      return
    default:
      throw new AppError('VALIDATION_FAILED', [{ path: 'kind', issue: 'not a list change' }])
  }
}

function readable(id: string, entry: Y.Map<unknown>): ListItem[] {
  try {
    return [readItem(id, entry)]
  } catch {
    return []
  }
}

function readItems(items: Items): ListItem[] {
  return [...items.entries()]
    .flatMap(([id, entry]) => readable(id, entry))
    .sort((left, right) => compareText(left.order, right.order) || compareText(left.id, right.id))
}

export function createListOps(doc: Y.Doc, stamp: Stamper): DocumentOps {
  const { items } = initListLayout(doc)
  return {
    apply: (change): void => {
      applyItemChange(items, stamp, change)
    },
    events: (): CalendarEvent[] => [],
    items: (): ListItem[] => readItems(items),
  }
}
