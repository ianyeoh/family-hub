import { Sha256 } from '@aws-crypto/sha256-js'
import { defaultProvider } from '@aws-sdk/credential-provider-node'
import type { DailySnapshotObject } from '@family-hub/db'
import { SignatureV4 } from '@smithy/signature-v4'

const TIMEOUT_MS = 20_000

export interface ObjectWriterOptions {
  region: string
  bucket: string
  fetch?: typeof fetch
  credentials?: () => Promise<{
    accessKeyId: string
    secretAccessKey: string
    sessionToken?: string
  }>
}

function taggingHeader(tags: Record<string, string>): string {
  return new URLSearchParams(tags).toString()
}

export function createObjectWriter(
  options: ObjectWriterOptions,
): (object: DailySnapshotObject) => Promise<void> {
  const { region, bucket, fetch: send = fetch, credentials = defaultProvider() } = options
  const hostname = `${bucket}.s3.${region}.amazonaws.com`
  const signer = new SignatureV4({
    service: 's3',
    region,
    credentials,
    sha256: Sha256,
    uriEscapePath: false,
  })
  return async ({ key, body, tags }) => {
    const path = `/${key}`
    const signed = await signer.sign({
      method: 'PUT',
      protocol: 'https:',
      hostname,
      path,
      headers: {
        host: hostname,
        'content-type': 'application/octet-stream',
        'x-amz-tagging': taggingHeader(tags),
      },
      body,
    })
    const response = await send(`https://${hostname}${path}`, {
      method: 'PUT',
      headers: signed.headers,
      body: new Uint8Array(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`S3_PUT_FAILED HTTP_${String(response.status)}`)
  }
}
