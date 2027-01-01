import { describe, expect, it, vi, type Mock } from 'vitest'
import { createObjectWriter } from './create-object-writer'

const CREDENTIALS = async (): Promise<{ accessKeyId: string; secretAccessKey: string }> => {
  await Promise.resolve()
  return { accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'secret' }
}

function setup(status = 200): {
  fetch: Mock<typeof globalThis.fetch>
  write: ReturnType<typeof createObjectWriter>
} {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(null, { status }))
  const write = createObjectWriter({
    region: 'us-east-1',
    bucket: 'family-hub-dev-documents',
    fetch,
    credentials: CREDENTIALS,
  })
  return { fetch, write }
}

describe('F79 createObjectWriter', () => {
  it('puts the bytes at the key with the tag header and a signature', async () => {
    const { fetch, write } = setup()

    await write({
      key: 'hh_1/docs/cal/daily/2026-01-01.bin',
      body: new Uint8Array([1, 2, 3]),
      tags: { retention: 'daily' },
    })

    const [url, init] = fetch.mock.calls[0] ?? []
    const headers = new Headers(init?.headers)
    expect(url).toBe(
      'https://family-hub-dev-documents.s3.us-east-1.amazonaws.com/hh_1/docs/cal/daily/2026-01-01.bin',
    )
    expect(init?.method).toBe('PUT')
    expect(init?.body).toEqual(new Uint8Array([1, 2, 3]))
    expect(headers.get('x-amz-tagging')).toBe('retention=daily')
    expect(headers.get('authorization')).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/.*\/us-east-1\/s3\//,
    )
    expect(headers.get('authorization')).toContain('x-amz-tagging')
  })

  it('fails when the bucket answers with an error status', async () => {
    const { write } = setup(403)

    await expect(
      write({ key: 'a/b.bin', body: new Uint8Array(), tags: { retention: 'daily' } }),
    ).rejects.toThrow('HTTP_403')
  })
})
