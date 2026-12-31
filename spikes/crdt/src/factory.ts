import { LoroDocument } from './loro-document.ts'
import type { CreateOptions, Library, SharedDocument } from './shared-document.ts'
import { YjsDocument } from './yjs-document.ts'

export type CompactableDocument = SharedDocument & { compact(): Uint8Array }

export const libraries: Library[] = ['yjs', 'loro']

export function createDocument(library: Library, options: CreateOptions): CompactableDocument {
  return library === 'yjs' ? new YjsDocument(options) : new LoroDocument(options)
}
