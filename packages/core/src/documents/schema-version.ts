import * as Y from 'yjs'

export const SCHEMA_VERSION = 1
const SEED_CLIENT_ID = 0

export function applySchemaSeed(doc: Y.Doc): void {
  const seed = new Y.Doc()
  seed.clientID = SEED_CLIENT_ID
  seed.getMap('meta').set('schemaVersion', SCHEMA_VERSION)
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(seed))
}
