import { generateKeyBetween } from 'fractional-indexing'
import { orderForMove, randomTitle } from './random-change.ts'
import { equalOn, finish, openSession, settle, sleep } from './session.ts'
import type { Client } from './session.ts'

const SECONDS = Number(process.env.SESSION_SECONDS ?? 600)

const session = openSession('list')
const [one, two, three] = session.clients
const seedItems = ['s1', 's2', 's3']

interface Expected {
  title?: string
  done?: boolean
  order?: string
}

const expectedSeed: Record<string, Expected> = {}
const expectedAdds: Record<string, string> = {}

const stamp = (client: Client) => ({ by: client.id, at: client.ctx.stamp() })

seedItems.forEach((id, index) => {
  one.send({
    ...stamp(one),
    kind: 'item.add',
    itemId: id,
    title: `seed-${id}`,
    order: generateKeyBetween(index === 0 ? null : `a${index - 1}`, `a${index}`),
  })
})
await settle(session)

function ownChange(client: Client, ownId: string, kind: 'rename' | 'tick' | 'move' | 'add'): void {
  const expected = (expectedSeed[ownId] ??= {})
  if (kind === 'add') {
    const itemId = client.ctx.nextId()
    const title = randomTitle(client.rng)
    expectedAdds[itemId] = title
    const items = client.doc.readListItems()
    client.send({
      ...stamp(client),
      kind: 'item.add',
      itemId,
      title,
      order: generateKeyBetween(items.at(-1)?.order ?? null, null),
    })
  } else if (kind === 'rename') {
    expected.title = randomTitle(client.rng)
    client.send({ ...stamp(client), kind: 'item.rename', itemId: ownId, title: expected.title })
  } else if (kind === 'tick') {
    expected.done = client.rng.chance(0.5)
    client.send({ ...stamp(client), kind: 'item.tick', itemId: ownId, done: expected.done })
  } else {
    const items = client.doc.readListItems()
    expected.order = orderForMove(items, ownId, client.rng.int(items.length))
    client.send({ ...stamp(client), kind: 'item.move', itemId: ownId, order: expected.order })
  }
}

const kinds = ['rename', 'tick', 'move', 'add', 'add'] as const

session.relay.pause(three.id)

const online = [one, two].map(async (client, index) => {
  await sleep(300 * index)
  for (let second = 0; second < SECONDS; second++) {
    ownChange(client, seedItems[index], client.rng.pick(kinds))
    await sleep(1000)
  }
})

const offline = (async () => {
  const offlineKinds = ['add', 'add', 'rename', 'tick', 'move'] as const
  const moments = offlineKinds.map(() => three.rng.int(SECONDS * 1000)).sort((a, b) => a - b)
  let elapsed = 0
  for (const [index, moment] of moments.entries()) {
    await sleep(moment - elapsed)
    elapsed = moment
    ownChange(three, 's3', offlineKinds[index])
  }
})()

await Promise.all([...online, offline])
const offlineSnapshot = three.doc.readListItems().length
session.relay.resume(three.id)
await settle(session, 3000)

const finalItems = new Map(one.doc.readListItems().map((item) => [item.id, item]))
const missingAdds = Object.entries(expectedAdds)
  .filter(([id, title]) => finalItems.get(id)?.title !== title)
  .map(([id]) => id)
const wrongSeed = Object.entries(expectedSeed).flatMap(([id, expected]) =>
  Object.entries(expected)
    .filter(([field, value]) => finalItems.get(id)?.[field as keyof Expected] !== value)
    .map(([field]) => `${id}.${field}`),
)
const equal = equalOn(session, 'list')
finish('offline-session', session, equal && missingAdds.length === 0 && wrongSeed.length === 0, {
  seconds: SECONDS,
  equal,
  addsExpected: Object.keys(expectedAdds).length,
  missingAdds,
  wrongSeed,
  offlineViewSize: offlineSnapshot,
  finalItems: finalItems.size,
})
