import { toListItemId } from '../domain/event-id'
import { toMemberId } from '../domain/ids'
import type { ListItem } from '../domain/list-item'

export function buildListItem(overrides: Partial<ListItem> = {}): ListItem {
  return {
    id: toListItemId('itm_01HZX3K9M2Q7R8S5T6V0W1XY2A'),
    title: 'Milk',
    done: false,
    doneBy: null,
    doneAt: null,
    order: 'a0',
    notes: '',
    createdBy: toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2A'),
    createdAt: '2026-01-01T00:00:00.000Z',
    lastChangedBy: null,
    lastChangedAt: '2026-01-01T00:00:00.000Z',
    deleted: false,
    deletedAt: null,
    ...overrides,
  }
}
