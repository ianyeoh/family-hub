import { Client, iamPublish, seg, sleep, tokens, now } from './lib'

const A = `/household/${seg(tokens.hhA)}`
const B = `/household/${seg(tokens.hhB)}`
const T = tokens.tokens
const res: Record<string, unknown> = {}
const summarize = (name: string, rs: { ok: boolean; why?: string; ms: number }[], expectOk: boolean) => {
  const good = rs.filter((r) => r.ok === expectOk).length
  const reasons = [...new Set(rs.filter((r) => r.ok !== expectOk || !expectOk).map((r) => (r.why ?? 'ok').replace(/[0-9a-f-]{20,}/g, '<id>').slice(0, 140)))]
  res[name] = { expected: expectOk ? 'accepted' : 'rejected', asExpected: `${good}/${rs.length}`, reasons, ms: rs.map((r) => Math.round(r.ms)) }
  console.log(name, JSON.stringify(res[name]))
}

const windowStart = Date.now()
// 7a
const r7a: { ok: boolean; why?: string; ms: number }[] = []
for (let i = 0; i < 20; i++) {
  const c = new Client(T.a1)
  const k = await c.connect()
  r7a.push(k.ok ? await c.subscribe(`${A}/*`) : k)
  c.close()
}
summarize('7a a1 subscribe hhA/*', r7a, true)
// 7b
const r7b: { ok: boolean; why?: string; ms: number }[] = []
for (const tok of [undefined, 'fhd_wrongwrongwrongwrongwrongwrongwrongwrongwro']) {
  for (let i = 0; i < 10; i++) {
    const c = new Client(tok)
    const k = await c.connect()
    r7b.push(k.ok ? await c.subscribe(`${A}/*`) : k)
    c.close()
  }
}
summarize('7b no token (10) + wrong token (10)', r7b, false)
// 7c
const sevenC = async (label: string) => {
  const c = new Client(T.a1)
  await c.connect()
  const rs: { ok: boolean; why?: string; ms: number }[] = []
  for (const [ch, n] of [[`${B}/docs`, 7], [`${B}/*`, 7], ['/household/*', 6]] as [string, number][]) for (let i = 0; i < n; i++) rs.push(await c.subscribe(ch))
  c.close()
  summarize(label, rs, false)
}
await sevenC('7c a1 subscribe hhB/docs x7, hhB/* x7, /household/* x6')
res.windowSeconds = (Date.now() - windowStart) / 1000
console.log('7a-7c window seconds', res.windowSeconds)
console.log('waiting 70 s'); await sleep(70000)
await sevenC('7c repeat 70 s later')

// 7d
const a1 = new Client(T.a1), a2 = new Client(T.a2)
await a1.connect(); await a2.connect()
console.log('a2 sub', await a2.subscribe(`${A}/*`))
const d1: { ok: boolean; why?: string; ms: number }[] = []
for (let i = 0; i < 10; i++) d1.push(await a1.publish(`${A}/docs`, [JSON.stringify({ i })]))
summarize('7d a1 publish hhA/docs', d1, false)
const d2: { ok: boolean; why?: string; ms: number }[] = []
const sentAt: number[] = []
for (let i = 0; i < 10; i++) { sentAt.push(now()); d2.push(await a1.publish(`${A}/presence`, [JSON.stringify({ type: 'presence', i })])); await sleep(200) }
summarize('7d a1 publish hhA/presence', d2, true)
await sleep(1500)
const lat = a2.received.filter((r) => r.event.includes('"presence"')).map((r) => r.event)
res['7d a2 received presence'] = lat.length
// per-message latency: publish_success return vs data frame arrival (a1 publishes from same host)
console.log('7d a2 received presence', lat.length, 'of 10; docs msgs seen by a2:', a2.received.filter((r) => !r.event.includes('presence')).length)
const lats = a2.received.map((r, i) => Math.round(r.at - sentAt[i]))
console.log('7d publish-start to a2-receipt ms', JSON.stringify(lats))
res['7d latencies ms'] = lats

// 7e
const b1 = new Client(T.b1)
await b1.connect(); console.log('b1 sub', await b1.subscribe(`${B}/*`))
const a2before = a2.received.length
const pubs = []
for (let i = 0; i < 20; i++) pubs.push(await iamPublish(`${A}/docs`, [JSON.stringify({ type: 'doc.update', i })]))
console.log('7e server publish statuses', JSON.stringify([...new Set(pubs.map((p) => p.status))]), pubs[0].body)
await sleep(3000)
res['7e'] = { b1Received: b1.received.length, a2Received: a2.received.length - a2before, publishStatuses: [...new Set(pubs.map((p) => p.status))] }
console.log('7e', JSON.stringify(res['7e']))
a1.close(); a2.close(); b1.close()
console.log('RESULT_JSON', JSON.stringify(res))
