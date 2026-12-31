import { Rng } from './rng.ts'
import type { SharedDocument } from './shared-document.ts'

interface Held {
  from: string
  to: string
  update: Uint8Array
}

export class Relay {
  private readonly rng: Rng
  private readonly clients = new Map<string, SharedDocument>()
  private readonly paused = new Set<string>()
  private readonly outbox = new Map<string, Held[]>()
  private readonly inbox = new Map<string, Held[]>()
  private inFlight = 0
  delivered = 0
  duplicated = 0

  constructor(readonly seed: number) {
    this.rng = new Rng(seed)
    console.log(`relay seed ${seed}`)
  }

  register(clientId: string, doc: SharedDocument): void {
    this.clients.set(clientId, doc)
  }

  publish(from: string, update: Uint8Array): void {
    if (update.byteLength === 0) return
    for (const to of this.clients.keys()) {
      if (to === from) continue
      const copies = this.rng.chance(0.1) ? 2 : 1
      this.duplicated += copies - 1
      for (let i = 0; i < copies; i++) this.route({ from, to, update })
    }
  }

  pause(clientId: string): void {
    this.paused.add(clientId)
  }

  resume(clientId: string): void {
    this.paused.delete(clientId)
    const held = [...(this.outbox.get(clientId) ?? []), ...(this.inbox.get(clientId) ?? [])]
    this.outbox.delete(clientId)
    this.inbox.delete(clientId)
    for (const message of held) this.route(message)
  }

  private hold(box: Map<string, Held[]>, key: string, message: Held): void {
    box.set(key, [...(box.get(key) ?? []), message])
  }

  private route(message: Held): void {
    if (this.paused.has(message.from)) return this.hold(this.outbox, message.from, message)
    if (this.paused.has(message.to)) return this.hold(this.inbox, message.to, message)
    this.inFlight += 1
    const delay = this.rng.int(501)
    setTimeout(() => {
      this.inFlight -= 1
      if (this.paused.has(message.to)) return this.hold(this.inbox, message.to, message)
      this.clients.get(message.to)?.applyRemoteUpdate(message.update)
      this.delivered += 1
    }, delay)
  }

  get pending(): number {
    const held = (box: Map<string, Held[]>) =>
      [...box.values()].reduce((sum, list) => sum + list.length, 0)
    return this.inFlight + held(this.outbox) + held(this.inbox)
  }
}
