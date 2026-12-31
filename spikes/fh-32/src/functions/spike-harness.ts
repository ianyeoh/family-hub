import { Sha256 } from '@aws-crypto/sha256-js'
import { HttpRequest } from '@smithy/protocol-http'
import { SignatureV4 } from '@smithy/signature-v4'
import WebSocket from 'ws'

// Throwaway spike code (FH-32): runs the 8a delivery test from inside us-east-1 so the dev machine's distance does not count.
// Payload: { tokens: {a1,a2,a3,b1}, chA, chB, n, intervalMs }. Tokens are never logged.
const HTTP = process.env.FH_SPIKE_HTTP_DNS as string
const RT = process.env.FH_SPIKE_REALTIME_DNS as string
const now = () => Number(process.hrtime.bigint() / 1000n) / 1000
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function sub(token: string, channel: string) {
  const got: { seq: number; at: number }[] = []
  const hdr = Buffer.from(JSON.stringify({ host: HTTP, Authorization: token })).toString('base64url')
  const ws = new WebSocket(`wss://${RT}/event/realtime`, ['aws-appsync-event-ws', `header-${hdr}`])
  const ready = new Promise<void>((resolve, reject) => {
    ws.on('error', reject)
    ws.on('open', () => ws.send(JSON.stringify({ type: 'connection_init' })))
    ws.on('message', (raw) => {
      const m = JSON.parse(raw.toString())
      if (m.type === 'connection_ack') ws.send(JSON.stringify({ type: 'subscribe', id: 's1', channel, authorization: { host: HTTP, Authorization: token } }))
      else if (m.type === 'subscribe_success') resolve()
      else if (m.type === 'subscribe_error' || m.type === 'connection_error') reject(new Error(m.type))
      else if (m.type === 'data') got.push({ seq: JSON.parse(m.event).seq, at: now() })
    })
  })
  return { ws, got, ready }
}

export const handler = async (e: { tokens: Record<string, string>; chA: string; chB: string; n: number; intervalMs: number }) => {
  const signer = new SignatureV4({
    service: 'appsync', region: process.env.AWS_REGION as string, sha256: Sha256,
    credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID as string, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY as string, sessionToken: process.env.AWS_SESSION_TOKEN },
  })
  const clients = { a1: sub(e.tokens.a1, e.chA), a2: sub(e.tokens.a2, e.chA), a3: sub(e.tokens.a3, e.chA), b1: sub(e.tokens.b1, e.chB) }
  await Promise.all(Object.values(clients).map((c) => c.ready))
  const sentAt = new Map<number, number>()
  const ackAt = new Map<number, number>()
  const pad = 'A'.repeat(1024)
  const statuses: Record<string, number> = {}
  for (let i = 0; i < e.n; i++) {
    const body = JSON.stringify({ channel: e.chA.replace('/*', '/docs'), events: [JSON.stringify({ type: 'doc.update', seq: i, update: pad })] })
    const req = new HttpRequest({ method: 'POST', protocol: 'https:', hostname: HTTP, path: '/event', headers: { host: HTTP, 'content-type': 'application/json' }, body })
    const signed = await signer.sign(req)
    sentAt.set(i, now())
    const res = await fetch(`https://${HTTP}/event`, { method: 'POST', headers: signed.headers as Record<string, string>, body })
    await res.text()
    ackAt.set(i, now())
    statuses[res.status] = (statuses[res.status] ?? 0) + 1
    await sleep(Math.max(0, e.intervalMs - (now() - (sentAt.get(i) as number))))
  }
  await sleep(3000)
  const pct = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)] }
  const stat = (xs: number[]) => ({ n: xs.length, p50: pct(xs, 50), p95: pct(xs, 95), p99: pct(xs, 99), max: Math.max(...xs), min: Math.min(...xs) })
  const out: Record<string, unknown> = { statuses, publishHttpMs: stat([...ackAt].map(([i, t]) => t - (sentAt.get(i) as number))) }
  const all: number[] = []
  const after: number[] = []
  for (const k of ['a1', 'a2', 'a3'] as const) {
    const g = clients[k].got
    const seqs = g.map((x) => x.seq)
    all.push(...g.map((x) => x.at - (sentAt.get(x.seq) as number)))
    after.push(...g.map((x) => x.at - (ackAt.get(x.seq) as number)))
    out[k] = { received: new Set(seqs).size, duplicates: seqs.length - new Set(seqs).size, inOrder: seqs.every((s, i) => i === 0 || s > seqs[i - 1]) }
  }
  out.b1Received = clients.b1.got.length
  out.publishStartToReceiptMs = stat(all)
  out.ackToReceiptMs = stat(after)
  for (const c of Object.values(clients)) c.ws.close()
  return out
}
