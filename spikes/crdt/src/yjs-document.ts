import * as Y from 'yjs'
import { BaseDocument } from './base-document.ts'
import type { Path } from './plan.ts'
import type { CreateOptions, Scalar } from './shared-document.ts'

export class YjsDocument extends BaseDocument {
  readonly doc = new Y.Doc()

  constructor(options: CreateOptions) {
    super()
    this.doc.clientID = options.peer
    if (options.state) Y.applyUpdate(this.doc, options.state)
  }

  private walk(path: Path): Y.Map<unknown> | undefined {
    let node: Y.Map<unknown> = this.doc.getMap(path[0])
    for (const key of path.slice(1)) {
      const next = node.get(key)
      if (!(next instanceof Y.Map)) return undefined
      node = next
    }
    return node
  }

  protected has(path: Path): boolean {
    return this.walk(path) !== undefined
  }

  protected ensureMap(path: Path): void {
    const parent = this.walk(path.slice(0, -1))
    if (!parent) throw new Error(`missing parent for ${path.join('/')}`)
    const key = path[path.length - 1]
    if (!(parent.get(key) instanceof Y.Map)) parent.set(key, new Y.Map())
  }

  protected put(path: Path, value: Scalar): void {
    const parent = this.walk(path.slice(0, -1))
    if (!parent) throw new Error(`missing parent for ${path.join('/')}`)
    parent.set(path[path.length - 1], value)
  }

  protected remove(path: Path): void {
    this.walk(path.slice(0, -1))?.delete(path[path.length - 1])
  }

  protected capture(write: () => void): Uint8Array {
    let out = new Uint8Array(0)
    const listener = (update: Uint8Array) => {
      out = update
    }
    this.doc.on('update', listener)
    this.doc.transact(write)
    this.doc.off('update', listener)
    return out
  }

  protected rootJson(root: 'items' | 'events'): Record<string, unknown> {
    return this.doc.getMap(root).toJSON()
  }

  applyRemoteUpdate(update: Uint8Array): void {
    Y.applyUpdate(this.doc, update)
  }

  encodeState(): Uint8Array {
    return Y.encodeStateAsUpdate(this.doc)
  }

  compact(): Uint8Array {
    const fresh = new Y.Doc()
    Y.applyUpdate(fresh, Y.encodeStateAsUpdate(this.doc))
    return Y.encodeStateAsUpdate(fresh)
  }
}
