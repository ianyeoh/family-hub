import {
  isEventId,
  isListItemId,
  isMemberId,
  type EventId,
  type ListItemId,
  type MemberId,
  type OriginRange,
} from '@family-hub/core'
import {
  readNullableString,
  readNullableStringList,
  readNumber,
  readOf,
  type Item,
} from './item-fields'

function isRangeEntityId(value: string): value is EventId | ListItemId {
  return isEventId(value) || isListItemId(value)
}

function readOwner(item: Item): MemberId | null {
  const owner = readNullableString(item, 'owner')
  return owner === null ? null : readOf({ owner }, 'owner', isMemberId)
}

export function mapOriginRange(item: Item): OriginRange {
  return {
    client: readNumber(item, 'client'),
    clock: readNumber(item, 'clock'),
    length: readNumber(item, 'length'),
    fields: readNullableStringList(item, 'fields'),
    eventId: readOf(item, 'eventId', isRangeEntityId),
    owner: readOwner(item),
  }
}

export function toOriginRangeItem(householdId: string, docId: string, range: OriginRange): Item {
  return {
    entity: 'docRange',
    hhId: householdId,
    docId,
    client: range.client,
    clock: range.clock,
    length: range.length,
    fields: range.fields,
    eventId: range.eventId,
    owner: range.owner,
  }
}
