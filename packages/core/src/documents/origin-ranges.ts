import type * as Y from 'yjs'
import { idKey, type OriginRange } from './document-rules'
import type { Resolved } from './update-resolver'

function byItemId([a]: [Y.Item, Resolved], [b]: [Y.Item, Resolved]): number {
  return a.id.client - b.id.client || a.id.clock - b.id.clock
}

function continues(last: OriginRange | undefined, item: Y.Item, value: Resolved): boolean {
  return (
    last !== undefined &&
    last.client === item.id.client &&
    last.clock + last.length === item.id.clock &&
    last.eventId === value.entityId &&
    last.owner === value.owner
  )
}

function rangeOf(item: Y.Item, value: Resolved): OriginRange {
  return {
    client: item.id.client,
    clock: item.id.clock,
    length: item.length,
    fields: Array.from({ length: item.length }, () => value.field),
    eventId: value.entityId,
    owner: value.owner,
  }
}

export function buildRanges(resolved: Map<Y.Item, Resolved>): OriginRange[] {
  const ranges: OriginRange[] = []
  for (const [item, value] of [...resolved.entries()].sort(byItemId)) {
    const last = ranges.at(-1)
    if (last && continues(last, item, value)) {
      last.length += item.length
      last.fields.push(...rangeOf(item, value).fields)
    } else {
      ranges.push(rangeOf(item, value))
    }
  }
  return ranges
}

export function writtenOrigins(items: Y.Item[]): Set<string> {
  const written = new Set<string>()
  for (const item of items) {
    if (item.origin) written.add(idKey(item.origin.client, item.origin.clock))
    for (let offset = 1; offset < item.length; offset += 1) {
      written.add(idKey(item.id.client, item.id.clock + offset - 1))
    }
  }
  return written
}
