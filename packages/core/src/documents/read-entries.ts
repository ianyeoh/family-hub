import * as Y from 'yjs'
import { InvalidEntityIdError } from '../ids/invalid-entity-id-error'

export function readEntries<T>(
  entries: Y.Map<Y.Map<unknown>>,
  read: (id: string, entry: Y.Map<unknown>) => T,
): T[] {
  return [...entries.entries()].flatMap(([id, entry]) => {
    if (!(entry instanceof Y.Map)) return []
    try {
      return [read(id, entry)]
    } catch (error) {
      if (error instanceof InvalidEntityIdError) return []
      throw error
    }
  })
}
