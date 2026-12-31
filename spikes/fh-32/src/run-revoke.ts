import { createHash } from 'node:crypto'
import { GetFunctionConfigurationCommand, LambdaClient, UpdateFunctionConfigurationCommand } from '@aws-sdk/client-lambda'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { Client, iamPublish, now, seg, sleep, tokens } from './lib'

// Step 11. Admin role is used only for update-function-configuration here.
const FN = 'family-hub-dev-spike32-authorizer'
const lambda = new LambdaClient({ region: 'us-east-1', credentials: fromNodeProviderChain() })
const ch = `/household/${seg(tokens.hhA)}/revoke`
const r1 = tokens.tokens.r1
const r1Hash = createHash('sha256').update(r1.slice(4)).digest('hex')

const open = new Client(r1)
console.log('before: connect', (await open.connect()).ok, 'subscribe', (await open.subscribe(ch)).ok)
await iamPublish(ch, [JSON.stringify({ k: 'before-removal' })])
await sleep(1500)
console.log('open socket received before removal:', open.received.length)

const cfg = await lambda.send(new GetFunctionConfigurationCommand({ FunctionName: FN }))
const map = JSON.parse(cfg.Environment?.Variables?.FH_SPIKE_DEVICE_TOKEN_HASHES ?? '{}') as Record<string, string>
if (!(r1Hash in map)) throw new Error('r1 hash not in map')
delete map[r1Hash]
await lambda.send(new UpdateFunctionConfigurationCommand({ FunctionName: FN, Environment: { Variables: { ...cfg.Environment?.Variables, FH_SPIKE_DEVICE_TOKEN_HASHES: JSON.stringify(map) } } }))
// wait until the update is applied (LastUpdateStatus) so t0 is the moment the new config is live
for (;;) {
  const s = await lambda.send(new GetFunctionConfigurationCommand({ FunctionName: FN }))
  if (s.LastUpdateStatus === 'Successful') break
  await sleep(500)
}
const t0 = now()
console.log(new Date().toISOString(), 'hash removed; config live. t0')
let rejectedAtS: number | null = null
const attempts: string[] = []
for (let i = 0; i < 20; i++) {
  const c = new Client(r1)
  const k = await c.connect()
  const s = k.ok ? await c.subscribe(ch) : k
  const sec = Math.round((now() - t0) / 100) / 10
  attempts.push(`${sec}s ${s.ok ? 'ACCEPTED' : 'rejected: ' + (s.why ?? '').slice(0, 80)}`)
  console.log(attempts[attempts.length - 1])
  c.close()
  if (!k.ok && rejectedAtS === null) { rejectedAtS = sec; if (i >= 2) break }
  if (rejectedAtS === null || i < 2) await sleep(10000)
}
// publish after removal: does the open socket keep receiving?
const before = open.received.length
await iamPublish(ch, [JSON.stringify({ k: 'after-removal' })])
await sleep(2000)
const stillReceives = open.received.length > before
console.log('open socket kept receiving after removal:', stillReceives, 'closed', JSON.stringify(open.closed ?? null))
await sleep(70000)
const before2 = open.received.length
await iamPublish(ch, [JSON.stringify({ k: 'after-removal-+70s' })])
await sleep(2000)
console.log('open socket still receiving 70 s later:', open.received.length > before2, 'closed', JSON.stringify(open.closed ?? null))
console.log('RESULT_JSON', JSON.stringify({ firstRejectedAtSeconds: rejectedAtS, attempts, openSocketReceivesAfterRemoval: stillReceives, openSocketReceives70sLater: open.received.length > before2, closed: open.closed ?? null }))
open.close()
