import { randomListChange } from './random-change.ts'
import { equalOn, finish, openSession, settle, sleep } from './session.ts'

const SECONDS = Number(process.env.SESSION_SECONDS ?? 300)

const session = openSession('list')

await Promise.all(
  session.clients.map(async (client, index) => {
    await sleep(Math.floor((1000 / 3) * index))
    for (let second = 0; second < SECONDS; second++) {
      client.send(randomListChange(client.rng, client.doc, client.ctx))
      await sleep(1000)
    }
  }),
)

await settle(session)
const ok = equalOn(session, 'list')
finish('list-session', session, ok, {
  seconds: SECONDS,
  items: session.clients[0].doc.readListItems().length,
  stateBytes: session.clients.map((client) => client.doc.encodeState().byteLength),
})
