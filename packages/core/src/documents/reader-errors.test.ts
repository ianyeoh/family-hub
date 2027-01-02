import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import { stepClock } from '../testing/document-copies'
import { createCalendarOps } from './calendar-document'
import { createListOps } from './list-document'

class BrokenEntry extends Y.Map<unknown> {
  override get(): never {
    throw new RangeError('storage fault')
  }
}

function stamp(): string {
  return stepClock().now()
}

describe('document readers', () => {
  it('lets an unexpected error out of the list reader', () => {
    const doc = new Y.Doc()
    const ops = createListOps(doc, stamp)
    doc.getMap('items').set(buildListItem().id, new BrokenEntry())

    expect(() => ops.items()).toThrow(RangeError)
  })

  it('lets an unexpected error out of the calendar reader', () => {
    const doc = new Y.Doc()
    const ops = createCalendarOps(doc, stamp)
    doc.getMap('events').set(buildCalendarEvent().id, new BrokenEntry())

    expect(() => ops.events()).toThrow(RangeError)
  })
})
