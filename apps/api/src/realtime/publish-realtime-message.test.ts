import { describe, expect, it } from 'vitest'
import { publishRealtimeMessage } from './publish-realtime-message'
import {
  HH,
  ENDPOINT,
  bodyOf,
  docUpdate,
  ok,
  publish,
  requestOf,
  setup,
} from './publish-realtime-kit'

describe('publishRealtimeMessage', () => {
  it('posts to the event path with the household channel segment hh-<ULID>', async () => {
    const { fetch, deps } = setup(ok)

    await publish(deps)

    const { url, init } = requestOf(fetch)
    expect(url).toBe(`https://${ENDPOINT}/event`)
    expect(init.method).toBe('POST')
    const body = bodyOf(fetch)
    expect(body.channel).toBe('/household/hh-01HZX3K9M2Q7R8S5T6V0W1XY2Z/docs')
    expect(body.events).toHaveLength(1)
    expect(body.events[0]).toBe(JSON.stringify(docUpdate('AQID')))
  })

  it('signs the request for service appsync', async () => {
    const { fetch, deps } = setup(ok)

    await publish(deps)

    const headers = new Headers(requestOf(fetch).init.headers)
    const authorization = headers.get('authorization') ?? ''
    expect(authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/\d{8}\/us-east-1\/appsync\/aws4_request/,
    )
    const signed = /SignedHeaders=([^,]*)/.exec(authorization)?.[1]?.split(';') ?? []
    expect(signed).toEqual(
      expect.arrayContaining(['host', 'content-type', 'x-amz-date', 'x-amz-content-sha256']),
    )
    expect(headers.get('x-amz-date')).toMatch(/^\d{8}T\d{6}Z$/)
  })

  it('logs a warning when a 200 response carries a failed entry', async () => {
    const { deps, logs } = setup(() =>
      Promise.resolve(
        Response.json({ successful: [], failed: [{ code: 'EventTooLargeException', index: 0 }] }),
      ),
    )

    await publish(deps)

    expect(logs).toEqual([
      expect.objectContaining({
        level: 'warn',
        requestId: 'req-1',
        householdId: HH,
        code: 'EventTooLargeException',
      }),
    ])
  })

  it('logs a warning when the 200 response body is not an object', async () => {
    const { deps, logs } = setup(() => Promise.resolve(Response.json('accepted')))

    await publish(deps)

    expect(logs).toEqual([
      expect.objectContaining({ level: 'warn', code: 'REALTIME_PUBLISH_FAILED' }),
    ])
  })

  it('logs a warning and does not throw when fetch fails', async () => {
    const { deps, logs } = setup(() => Promise.reject(new Error('socket hang up')))

    await expect(publish(deps)).resolves.toBeUndefined()

    expect(logs).toEqual([
      expect.objectContaining({ level: 'warn', householdId: HH, code: 'REALTIME_PUBLISH_FAILED' }),
    ])
  })

  it('logs a warning and does not throw on a 500', async () => {
    const { deps, logs } = setup(() => Promise.resolve(new Response('boom', { status: 500 })))

    await expect(publish(deps)).resolves.toBeUndefined()

    expect(logs).toEqual([
      expect.objectContaining({ level: 'warn', householdId: HH, code: 'HTTP_500' }),
    ])
  })

  it('does not throw and logs when the household id is invalid', async () => {
    const { fetch, deps, logs } = setup(ok)

    await expect(
      publishRealtimeMessage(
        {
          endpoint: ENDPOINT,
          region: 'us-east-1',
          householdId: 'mem_x',
          stream: 'docs',
          message: docUpdate('AQID'),
        },
        deps,
      ),
    ).resolves.toBeUndefined()

    expect(fetch).not.toHaveBeenCalled()
    expect(logs).toEqual([
      expect.objectContaining({ level: 'warn', code: 'REALTIME_PUBLISH_FAILED' }),
    ])
  })

  it('passes an abort signal to fetch', async () => {
    const { fetch, deps } = setup(ok)

    await publish(deps)

    expect(requestOf(fetch).init.signal).toBeInstanceOf(AbortSignal)
  })

  it('gives up on a publish that never answers', async () => {
    const { deps, logs } = setup(
      () =>
        new Promise<Response>(() => {
          return
        }),
    )

    await expect(publish({ ...deps, timeoutMs: 20 })).resolves.toBeUndefined()

    expect(logs).toEqual([
      expect.objectContaining({ level: 'warn', code: 'REALTIME_PUBLISH_FAILED' }),
    ])
  })

  it('never writes the message body or the update bytes to the log', async () => {
    const { deps, logs } = setup(() =>
      Promise.resolve(Response.json({ successful: [], failed: [{ code: 'Boom' }] })),
    )

    await publish(deps, docUpdate('SECRET-UPDATE-BYTES'))

    expect(JSON.stringify(logs)).not.toContain('SECRET-UPDATE-BYTES')
    expect(JSON.stringify(logs)).not.toContain('cli-1')
  })

  it('logs a warning when credentials cannot be loaded', async () => {
    const { fetch, deps, logs } = setup(ok)

    await publish({ ...deps, credentials: () => Promise.reject(new Error('no creds')) })

    expect(fetch).not.toHaveBeenCalled()
    expect(logs).toEqual([
      expect.objectContaining({ level: 'warn', code: 'REALTIME_PUBLISH_FAILED' }),
    ])
  })
})
