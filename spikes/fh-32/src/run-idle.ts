import { Client, iamPublish, now, seg, sleep, tokens } from './lib'

// Step 10. Idle subscriber on its own channel so concurrent tests do not touch it.
const IDLE_MS = Number(process.env.IDLE_MS ?? 30 * 60 * 1000)
const ch = `/household/${seg(tokens.hhA)}/idle`
const c = new Client(tokens.tokens.a1)
const conn = await c.connect()
const sub = await c.subscribe(ch)
console.log(new Date().toISOString(), 'connected', conn.ok, 'subscribed', sub.ok, 'connectionTimeoutMs', c.connectionTimeoutMs)
const t0 = now()
await sleep(IDLE_MS)
const ka = c.keepalives
const gaps = ka.slice(1).map((t, i) => Math.round(t - ka[i]))
console.log(new Date().toISOString(), 'idle done. keep-alives', ka.length, 'gap ms min/max', Math.min(...gaps), Math.max(...gaps), 'closed', JSON.stringify(c.closed ?? null), 'idleS', Math.round((now() - t0) / 1000))
const sentAt = now(); const r = await iamPublish(ch, [JSON.stringify({ type: 'doc.update', k: 'after-idle' })])
let waited = 0
while (!c.received.some((x) => x.event.includes('after-idle')) && waited < 15000) { await sleep(20); waited += 20 }
const got = c.received.find((x) => x.event.includes('after-idle'))
console.log('after idle: http', r.status, 'delivery ms', got ? Math.round(got.at - sentAt) : 'NOT RECEIVED')
const afterIdle = got ? Math.round(got.at - sentAt) : null

// Network cut simulated by terminating the socket (no close frame), 20 s offline, then reconnect.
c.ws.terminate()
await sleep(20000)
const t1 = now()
const c2 = new Client(tokens.tokens.a1)
const conn2 = await c2.connect()
const sub2 = await c2.subscribe(ch)
const reconnectMs = Math.round(now() - t1)
const r2 = await iamPublish(ch, [JSON.stringify({ type: 'doc.update', k: 'after-reconnect' })])
let w2 = 0
while (!c2.received.some((x) => x.event.includes('after-reconnect')) && w2 < 15000) { await sleep(20); w2 += 20 }
const got2 = c2.received.find((x) => x.event.includes('after-reconnect'))
console.log('reconnect: connect+subscribe ms', reconnectMs, conn2.ok, sub2.ok, 'http', r2.status, 'reconnect-start to receipt ms', got2 ? Math.round(got2.at - t1) : 'NOT RECEIVED')
console.log('RESULT_JSON', JSON.stringify({ keepalives: ka.length, gapMinMs: Math.min(...gaps), gapMaxMs: Math.max(...gaps), closed: c.closed ?? null, afterIdleMs: afterIdle, reconnectConnectSubscribeMs: reconnectMs, reconnectToReceiptMs: got2 ? Math.round(got2.at - t1) : null }))
c2.close()
