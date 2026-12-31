import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import WebSocket from 'ws'

// Throwaway spike code (FH-32). Config comes from a 0600 file outside the repo; tokens are never printed.
const dir = process.env.FH32_DIR as string
export const tokens = JSON.parse(readFileSync(`${dir}/tokens.json`, 'utf8')) as {
  hhA: string
  hhB: string
  tokens: Record<'a1' | 'a2' | 'a3' | 'b1' | 'r1', string>
}
const out = JSON.parse(readFileSync(`${dir}/outputs.json`, 'utf8'))['FamilyHub-Dev-Spike32-Realtime'] as {
  HttpDns: string
  RealtimeDns: string
  ApiId: string
}
/** Channel segment for a household id: '_' is not allowed in a channel segment. */
export const seg = (hh: string) => hh.replace('_', '-')
export const httpDns = out.HttpDns
export const realtimeDns = out.RealtimeDns
export const apiId = out.ApiId

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const now = () => Number(process.hrtime.bigint() / 1000n) / 1000 // ms, monotonic

export function pct(sorted: number[], p: number): number {
  if (!sorted.length) return NaN
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]
}

export type Msg = { type: string; id?: string; [k: string]: unknown }
export type Received = { channel?: string; at: number; wall: number; event: string; subId: string }

const b64url = (s: string) => Buffer.from(s).toString('base64url')

export class Client {
  ws!: WebSocket
  received: Received[] = []
  frames: { at: number; msg: Msg }[] = []
  closed?: { code: number; reason: string; at: number }
  keepalives: number[] = []
  connectionTimeoutMs?: number
  private waiters = new Map<string, (m: Msg) => void>()
  private subChannel = new Map<string, string>()
  constructor(public token: string | undefined, public name = 'c') {}

  /** Resolves {ok} after connection_ack, or {ok:false, why} on HTTP error / close / error frame. */
  connect(): Promise<{ ok: boolean; why?: string; ms: number }> {
    const t0 = now()
    const hdr: Record<string, string> = { host: httpDns }
    if (this.token !== undefined) hdr.Authorization = this.token
    const protocols = ['aws-appsync-event-ws', `header-${b64url(JSON.stringify(hdr))}`]
    return new Promise((resolve) => {
      let done = false
      const fin = (r: { ok: boolean; why?: string }) => {
        if (!done) {
          done = true
          resolve({ ...r, ms: now() - t0 })
        }
      }
      this.ws = new WebSocket(`wss://${realtimeDns}/event/realtime`, protocols)
      this.ws.on('unexpected-response', (_req, res) => fin({ ok: false, why: `http ${res.statusCode}` }))
      this.ws.on('error', (e) => fin({ ok: false, why: `error ${(e as Error).message}` }))
      this.ws.on('close', (code, reason) => {
        this.closed = { code, reason: reason.toString().slice(0, 200), at: now() }
        fin({ ok: false, why: `close ${code} ${reason.toString().slice(0, 120)}` })
      })
      this.ws.on('open', () => this.ws.send(JSON.stringify({ type: 'connection_init' })))
      this.ws.on('message', (raw) => {
        const at = now()
        const msg = JSON.parse(raw.toString()) as Msg
        this.frames.push({ at, msg })
        if (msg.type === 'connection_ack') {
          this.connectionTimeoutMs = msg.connectionTimeoutMs as number
          fin({ ok: true })
        } else if (msg.type === 'ka') this.keepalives.push(at)
        else if (msg.type === 'data') {
          this.received.push({ channel: this.subChannel.get(msg.id as string), at, wall: Date.now(), event: msg.event as string, subId: msg.id as string })
        } else if (msg.id && this.waiters.has(msg.id)) {
          this.waiters.get(msg.id)!(msg)
          this.waiters.delete(msg.id)
        } else if (msg.type === 'connection_error' || msg.type === 'error') fin({ ok: false, why: `${msg.type} ${JSON.stringify(msg.errors ?? msg).slice(0, 200)}` })
      })
    })
  }

  private auth() {
    const a: Record<string, string> = { host: httpDns }
    if (this.token !== undefined) a.Authorization = this.token
    return a
  }

  private request(m: Msg, okType: string, timeout = 10000): Promise<{ ok: boolean; why?: string; ms: number }> {
    const t0 = now()
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.waiters.delete(m.id as string)
        resolve({ ok: false, why: 'timeout', ms: now() - t0 })
      }, timeout)
      this.waiters.set(m.id as string, (r) => {
        clearTimeout(timer)
        resolve(r.type === okType ? { ok: true, ms: now() - t0 } : { ok: false, why: `${r.type} ${JSON.stringify(r.errors ?? r).slice(0, 200)}`, ms: now() - t0 })
      })
      this.ws.send(JSON.stringify(m))
    })
  }

  subscribe(channel: string) {
    const id = randomUUID()
    this.subChannel.set(id, channel)
    return this.request({ type: 'subscribe', id, channel, authorization: this.auth() }, 'subscribe_success')
  }

  publish(channel: string, events: string[]) {
    const id = randomUUID()
    return this.request({ type: 'publish', id, channel, events, authorization: this.auth() }, 'publish_success')
  }

  close() {
    try {
      this.ws?.close()
    } catch {
      /* ignore */
    }
  }
}

// SigV4 (IAM mode) publish over HTTP from the dev machine, with the profile's role credentials (no stored keys).
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { Sha256 } from '@aws-crypto/sha256-js'
import { HttpRequest } from '@smithy/protocol-http'
import { SignatureV4 } from '@smithy/signature-v4'

const signer = new SignatureV4({ service: 'appsync', region: 'us-east-1', sha256: Sha256, credentials: fromNodeProviderChain() })

export async function iamPublish(channel: string, events: string[]): Promise<{ status: number; body: string; sentWall: number; ms: number }> {
  const body = JSON.stringify({ channel, events })
  const req = new HttpRequest({
    method: 'POST',
    protocol: 'https:',
    hostname: httpDns,
    path: '/event',
    headers: { host: httpDns, 'content-type': 'application/json' },
    body,
  })
  const signed = await signer.sign(req)
  const sentWall = Date.now()
  const t0 = now()
  const res = await fetch(`https://${httpDns}/event`, { method: 'POST', headers: signed.headers as Record<string, string>, body })
  const text = await res.text()
  return { status: res.status, body: text.slice(0, 300), sentWall, ms: now() - t0 }
}
