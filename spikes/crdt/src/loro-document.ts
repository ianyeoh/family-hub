import { LoroDoc, LoroMap, isContainer } from 'loro-crdt'
import { BaseDocument } from './base-document.ts'
import type { Path } from './plan.ts'
import type { CreateOptions, Scalar } from './shared-document.ts'

export class LoroDocument extends BaseDocument {
  readonly doc = new LoroDoc()

  constructor(options: CreateOptions) {
    super()
    this.doc.setPeerId(options.peer)
    if (options.state) this.doc.import(options.state)
  }

  private walk(path: Path): LoroMap | undefined {
    let node: LoroMap = this.doc.getMap(path[0])
    for (const key of path.slice(1)) {
      const next = node.get(key)
      if (!isContainer(next) || !(next instanceof LoroMap)) return undefined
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
    if (!(parent.get(key) instanceof LoroMap)) parent.setContainer(key, new LoroMap())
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
    const from = this.doc.version()
    const opsBefore = this.doc.opCount()
    write()
    this.doc.commit()
    if (this.doc.opCount() === opsBefore) return new Uint8Array(0)
    return this.doc.export({ mode: 'update', from })
  }

  protected rootJson(root: 'items' | 'events'): Record<string, unknown> {
    return this.doc.getMap(root).toJSON()
  }

  applyRemoteUpdate(update: Uint8Array): void {
    this.doc.import(update)
  }

  encodeState(): Uint8Array {
    return this.doc.export({ mode: 'snapshot' })
  }

  compact(): Uint8Array {
    return this.doc.export({ mode: 'shallow-snapshot', frontiers: this.doc.frontiers() })
  }
}
