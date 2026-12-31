import { createDocument } from './factory.ts'
import type { CompactableDocument } from './factory.ts'
import { LogicalClock } from './rng.ts'
import type { ChangeContext } from './random-change.ts'
import type { DocumentKind, Library, SharedDocument } from './shared-document.ts'

export interface Replica {
  doc: CompactableDocument
  ctx: ChangeContext
}

export function makeReplicas(library: Library, kind: DocumentKind, count = 3): Replica[] {
  const clock = new LogicalClock()
  return Array.from({ length: count }, (_, index) => {
    const clientId = `cli_${index + 1}`
    let counter = 0
    return {
      doc: createDocument(library, { kind, peer: index + 1 }),
      ctx: {
        clientId,
        stamp: () => clock.now(),
        nextId: () => `${clientId}-${++counter}`,
      },
    }
  })
}

export function canonical(doc: SharedDocument, kind: DocumentKind): string {
  const sortKeys = (_key: string, value: unknown) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value
  return JSON.stringify(kind === 'list' ? doc.readListItems() : doc.readCalendarEvents(), sortKeys)
}

export function allEqual(docs: SharedDocument[], kind: DocumentKind): boolean {
  const first = canonical(docs[0], kind)
  return docs.every((doc) => canonical(doc, kind) === first)
}
