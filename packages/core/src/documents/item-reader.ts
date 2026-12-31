import type * as Y from 'yjs'
import { toListItemId } from '../domain/event-id'
import type { ListItem } from '../domain/list-item'
import {
  readBoolean,
  readMember,
  readNullableMember,
  readNullableString,
  readString,
} from './field-readers'

export function readItem(id: string, entry: Y.Map<unknown>): ListItem {
  return {
    id: toListItemId(id),
    title: readString(entry, 'title'),
    done: readBoolean(entry, 'done'),
    doneBy: readNullableMember(entry, 'doneBy'),
    doneAt: readNullableString(entry, 'doneAt'),
    order: readString(entry, 'order'),
    notes: readString(entry, 'notes'),
    createdBy: readMember(entry, 'createdBy'),
    createdAt: readString(entry, 'createdAt'),
    lastChangedBy: readNullableMember(entry, 'lastChangedBy'),
    lastChangedAt: readString(entry, 'lastChangedAt'),
    deleted: readBoolean(entry, 'deleted'),
    deletedAt: readNullableString(entry, 'deletedAt'),
  }
}
