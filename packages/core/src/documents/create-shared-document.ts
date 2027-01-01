import * as Y from 'yjs'
import type { CalendarEvent } from '../domain/calendar-event'
import { AppError } from '../errors/app-error'
import type { Clock } from '../domain/clock'
import type { MemberId } from '../domain/ids'
import type { ListItem } from '../domain/list-item'
import { createCalendarOps } from './calendar-document'
import { numericClientId } from './client-id'
import { documentKindOf } from './document-kind'
import type { DocumentOps } from './document-ops'
import type { Stamper } from './entry-writer'
import { createListOps } from './list-document'
import type { SharedDocument } from './shared-document'

export interface DocumentActor {
  memberId: MemberId | null
  clientId: string
}

export interface CreateSharedDocumentOptions {
  docId: string
  clock: Clock
  actor: DocumentActor
  state?: Uint8Array
}

function openDoc(options: CreateSharedDocumentOptions): Y.Doc {
  const doc = new Y.Doc()
  doc.clientID = numericClientId(options.actor.clientId)
  if (options.state) Y.applyUpdate(doc, options.state)
  return doc
}

function applyUpdate(doc: Y.Doc, update: Uint8Array): void {
  try {
    Y.applyUpdate(doc, update)
  } catch {
    throw new AppError('VALIDATION_FAILED', [{ path: 'update', issue: 'not decodable' }])
  }
}

function stamper(clock: Clock, actor: DocumentActor): Stamper {
  return (entry) => {
    const at = clock.now()
    entry.set('lastChangedBy', actor.memberId)
    entry.set('lastChangedAt', at)
    return at
  }
}

function captureUpdate(doc: Y.Doc, run: () => void): Uint8Array {
  let captured: Uint8Array = new Uint8Array(0)
  const listener = (update: Uint8Array): void => {
    captured = update
  }
  doc.on('update', listener)
  try {
    doc.transact(run)
  } finally {
    doc.off('update', listener)
  }
  return captured
}

function openOps(docId: string, doc: Y.Doc, stamp: Stamper): DocumentOps {
  return documentKindOf(docId) === 'calendar'
    ? createCalendarOps(doc, stamp)
    : createListOps(doc, stamp)
}

export function createSharedDocument(options: CreateSharedDocumentOptions): SharedDocument {
  const doc = openDoc(options)
  const ops = openOps(options.docId, doc, stamper(options.clock, options.actor))
  return {
    docId: options.docId,
    applyLocalChange: (change): Uint8Array =>
      captureUpdate(doc, () => {
        ops.apply(change)
      }),
    applyRemoteUpdate: (update): void => {
      if (update.length > 0) applyUpdate(doc, update)
    },
    encodeState: (): Uint8Array => Y.encodeStateAsUpdate(doc),
    readCalendarEvents: (): CalendarEvent[] => ops.events(),
    readListItems: (): ListItem[] => ops.items(),
  }
}
