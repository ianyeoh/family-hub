import type * as Y from 'yjs'
import { applySchemaSeed } from './schema-version'

export interface ListLayout {
  meta: Y.Map<unknown>
  items: Y.Map<Y.Map<unknown>>
}

export function initListLayout(doc: Y.Doc): ListLayout {
  applySchemaSeed(doc)
  return { meta: doc.getMap('meta'), items: doc.getMap('items') }
}
