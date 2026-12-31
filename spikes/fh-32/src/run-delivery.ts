import { writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { Client, iamPublish, now, pct, seg, sleep, tokens } from './lib'

const A = `/household/${seg(tokens.hhA)}`
const B = `/household/${seg(tokens.hhB)}`
const T = tokens.tokens
const clients = { a1: new Client(T.a1), a2: new Client(T.a2), a3: new Client(T.a3) }
const b1 = new Client(T.b1)
for (const [k, c] of Object.entries({ ...clients, b1 })) {
  const conn = await c.connect()
  const sub = await c.subscribe(k === 'b1' ? `${B}/*` : `${A}/*`)
  console.log(k, 'connect', conn.ok, 'subscribe', sub.ok)
}

const update = (kb: number) => randomBytes(Math.ceil((kb * 1024 * 3) / 4)).toString('base64').slice(0, kb * 1024)
const stats = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return { n: s.length, p50: pct(s, 50), p95: pct(s, 95), p99: pct(s, 99), max: s[s.length - 1], min: s[0] }
}
const round = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 10) / 10]))

async function batch(label: string, n: number, kb: number, intervalMs: number, settleMs: number) {
  const sent = new Map<number, number>()
  const upd = update(kb)
  const statuses: Record<string, number> = {}
  const bodies = new Set<string>()
  const pubMs: number[] = []
  const ackAt = new Map<number, number>()
  const base = Object.fromEntries(Object.entries(clients).map(([k, c]) => [k, c.received.length]))
  const b1Base = b1.received.length
  const tag = `${label}-${Date.now()}`
  for (let i = 0; i < n; i++) {
    const ev = JSON.stringify({ type: 'doc.update', tag, seq: i, update: upd })
    sent.set(i, now())
    const r = await iamPublish(`${A}/docs`, [ev])
    const key = String(r.status)
    statuses[key] = (statuses[key] ?? 0) + 1
    pubMs.push(r.ms)
    ackAt.set(i, now())
    if (r.status !== 200 || r.body.includes('"failed":[{')) bodies.add(r.body.slice(0, 250))
    if (intervalMs) await sleep(Math.max(0, intervalMs - r.ms))
  }
  await sleep(settleMs)
  const out: Record<string, unknown> = { label, n, payloadKB: kb, httpStatuses: statuses, rejectBodies: [...bodies] }
  out.publishHttpMs = round(stats(pubMs))
  const all: number[] = []
  const afterAck: number[] = []
  const rows: string[] = ['client,seq,latency_ms']
  for (const [k, c] of Object.entries(clients)) {
    const mine = c.received.slice(base[k]).map((r) => JSON.parse(r.event) as { tag: string; seq: number }).filter((e) => e.tag === tag)
    const recv = c.received.slice(base[k]).filter((r) => r.event.includes(tag))
    const seqs = recv.map((r) => (JSON.parse(r.event) as { seq: number }).seq)
    const lat = recv.map((r, idx) => r.at - (sent.get(seqs[idx]) as number))
    all.push(...lat)
    afterAck.push(...recv.map((r, idx) => r.at - (ackAt.get(seqs[idx]) as number)))
    recv.forEach((_r, idx) => rows.push(`${k},${seqs[idx]},${lat[idx].toFixed(1)}`))
    const dups = seqs.length - new Set(seqs).size
    const inOrder = seqs.every((s, i) => i === 0 || s > seqs[i - 1])
    out[k] = { received: new Set(seqs).size, ofSent: n, duplicates: dups, inOrder, latencyMs: round(stats(lat)) }
    void mine
  }
  out.allClientsLatencyMs = round(stats(all))
  out.afterHttpAckMs = round(stats(afterAck))
  out.b1Received = b1.received.slice(b1Base).length
  writeFileSync(`${process.env.FH32_DIR}/logs/${label}.csv`, rows.join('\n'))
  console.log(JSON.stringify(out))
  return out
}

const res: unknown[] = []
res.push(await batch('8a', 200, 1, 250, 3000))
res.push(await batch('8b', 20, 190, 1000, 5000))
res.push(await batch('8c', 5, 250, 1000, 3000))
console.log('open sockets closed?', JSON.stringify(Object.fromEntries(Object.entries(clients).map(([k, c]) => [k, c.closed ?? null]))))
console.log('RESULT_JSON', JSON.stringify(res))
for (const c of [...Object.values(clients), b1]) c.close()
