import { Sha256 } from '@aws-crypto/sha256-js'
import { HttpRequest } from '@smithy/protocol-http'
import { SignatureV4 } from '@smithy/signature-v4'

// Throwaway spike code (FH-32). Publishes through the Events HTTP endpoint with SigV4 using the function role.
export const handler = async (event: { channel: string; message?: string }) => {
  const host = process.env.FH_SPIKE_HTTP_DNS as string
  const region = process.env.AWS_REGION as string
  const body = JSON.stringify({ channel: event.channel, events: [JSON.stringify({ type: 'doc.update', msg: event.message ?? 'x' })] })
  const signer = new SignatureV4({
    service: 'appsync',
    region,
    sha256: Sha256,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID as string,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY as string,
      sessionToken: process.env.AWS_SESSION_TOKEN,
    },
  })
  const req = new HttpRequest({
    method: 'POST',
    protocol: 'https:',
    hostname: host,
    path: '/event',
    headers: { host, 'content-type': 'application/json' },
    body,
  })
  const signed = await signer.sign(req)
  const res = await fetch(`https://${host}/event`, { method: 'POST', headers: signed.headers as Record<string, string>, body })
  const text = await res.text()
  return { status: res.status, body: text.slice(0, 300) }
}
