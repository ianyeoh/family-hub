import { z } from 'zod'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createLambdaPublishers } from './create-lambda-publishers'

const BodySchema = z.object({ channel: z.string(), events: z.array(z.string()) })
const EventSchema = z.looseObject({ type: z.string(), hhId: z.string(), v: z.number() })
const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('createLambdaPublishers', () => {
  it('publishes a doc.compacted event to the events endpoint with the Lambda credentials', async () => {
    vi.stubEnv('AWS_ACCESS_KEY_ID', 'AKIDLAMBDA')
    vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'lambda-secret')
    vi.stubEnv('AWS_SESSION_TOKEN', 'lambda-token')
    const fetchMock = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(Response.json({ successful: [], failed: [] }))
    vi.stubGlobal('fetch', fetchMock)
    const { publishDocCompacted } = createLambdaPublishers({
      endpoint: 'events.example.com',
      region: 'us-east-1',
      writeLog: () => undefined,
    })

    await publishDocCompacted({ householdId: HH, docId: 'cal', snapshotSeq: 9 })

    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('https://events.example.com/event')
    const headers = new Headers(init?.headers)
    expect(headers.get('authorization')).toContain('Credential=AKIDLAMBDA/')
    expect(headers.get('x-amz-security-token')).toBe('lambda-token')
    const body = BodySchema.parse(JSON.parse(typeof init?.body === 'string' ? init.body : ''))
    expect(body.channel).toBe('/household/hh-01HZX3K9M2Q7R8S5T6V0W1XY2Z/docs')
    expect(EventSchema.parse(JSON.parse(body.events[0] ?? ''))).toMatchObject({
      v: 1,
      type: 'doc.compacted',
      hhId: HH,
      payload: { docId: 'cal', snapshotSeq: 9 },
    })
  })
})
