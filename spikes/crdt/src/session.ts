import { createDocument } from './factory.ts'
import type { CompactableDocument } from './factory.ts'
import type { ChangeContext } from './random-change.ts'
import { Relay } from './relay.ts'
import { LogicalClock, parseArgs, Rng } from './rng.ts'
import type { DocumentKind, Library } from './shared-document.ts'
import { allEqual } from './test-support.ts'

export interface Client {
  id: string
  doc: CompactableDocument
  ctx: ChangeContext
  rng: Rng
  send(change: Parameters<CompactableDocument['applyLocalChange']>[0]): void
}

export interface Session {
  library: Library
  seed: number
  relay: Relay
  clients: Client[]
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export function openSession(kind: DocumentKind): Session {
  const args = parseArgs(process.argv.slice(2))
  const library = args.library as Library
  if (library !== 'yjs' && library !== 'loro') throw new Error('--library yjs|loro is required')
  const seed = Number(args.seed)
  if (!Number.isInteger(seed)) throw new Error('--seed <integer> is required')
  console.log(`library ${library} kind ${kind} seed ${seed}`)
  const relay = new Relay(seed)
  const clock = new LogicalClock()
  const clients = [1, 2, 3].map((n): Client => {
    const id = `cli_${n}`
    let counter = 0
    const doc = createDocument(library, { kind, peer: n })
    relay.register(id, doc)
    return {
      id,
      doc,
      rng: new Rng(seed * 7 + n),
      ctx: { clientId: id, stamp: () => clock.now(), nextId: () => `${id}-${++counter}` },
      send(change) {
        relay.publish(id, doc.applyLocalChange(change))
      },
    }
  })
  return { library, seed, relay, clients }
}

export async function settle(session: Session, quietMs = 2000): Promise<void> {
  await sleep(quietMs)
  while (session.relay.pending > 0) await sleep(100)
}

export function finish(
  name: string,
  session: Session,
  ok: boolean,
  detail: Record<string, unknown>,
): void {
  const result = {
    name,
    library: session.library,
    seed: session.seed,
    ok,
    delivered: session.relay.delivered,
    duplicated: session.relay.duplicated,
    ...detail,
  }
  console.log(`RESULT ${JSON.stringify(result)}`)
  process.exit(ok ? 0 : 1)
}

export function equalOn(session: Session, kind: DocumentKind): boolean {
  return allEqual(
    session.clients.map((client) => client.doc),
    kind,
  )
}
