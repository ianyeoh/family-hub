import { describe, expect, it } from 'vitest'
import { createRealtimeAuthorizer } from './create-realtime-authorizer'
import {
  addDevice,
  addMember,
  authorizerFor,
  channelSegmentOf,
  depsOf,
  eventOf,
  type FakeWorld,
  HOUSEHOLD_A,
  makeWorld,
} from './realtime-test-kit'

const SEGMENT_A = channelSegmentOf(HOUSEHOLD_A)
const MEMBER_JWT = 'aaa.bbb.ccc'
const MEMBER_TOKEN = `Bearer ${MEMBER_JWT}`

function worldWithMember(): FakeWorld {
  const world = makeWorld()
  addMember(world, MEMBER_JWT, HOUSEHOLD_A)
  return world
}

describe('F46 realtime authorizer', () => {
  it('rejects a request with no token', async () => {
    const result = await authorizerFor(worldWithMember())(eventOf(undefined, 'EVENT_CONNECT'))

    expect(result).toEqual({ isAuthorized: false })
  })

  it.each([
    'Basic abc',
    'Bearer',
    'Bearer not-a-jwt',
    'Device abc',
    'Device fhd_',
    `Bearer ${'a.'.repeat(3000)}b`,
  ])('rejects the malformed token %s', async (token) => {
    const result = await authorizerFor(worldWithMember())(eventOf(token, 'EVENT_CONNECT'))

    expect(result.isAuthorized).toBe(false)
  })

  it('rejects a member token that fails verification before any household lookup', async () => {
    const world = makeWorld()
    const lookedUp: string[] = []
    const authorize = createRealtimeAuthorizer({
      ...depsOf(world),
      findHouseholdOfMember: (userId) => {
        lookedUp.push(userId)
        return Promise.resolve({ householdId: HOUSEHOLD_A, memberId: 'mem_x' })
      },
    })

    const result = await authorize(eventOf(MEMBER_TOKEN, 'EVENT_CONNECT'))

    expect({ result, lookedUp, codes: world.logs.map((entry) => entry.code) }).toEqual({
      result: { isAuthorized: false },
      lookedUp: [],
      codes: ['INVALID_TOKEN'],
    })
  })

  it('rejects a member who belongs to no household and logs NO_HOUSEHOLD', async () => {
    const world = makeWorld()
    world.orphans.add(MEMBER_JWT)

    const result = await authorizerFor(world)(eventOf(MEMBER_TOKEN, 'EVENT_CONNECT'))

    expect({ result, codes: world.logs.map((entry) => entry.code) }).toEqual({
      result: { isAuthorized: false },
      codes: ['NO_HOUSEHOLD'],
    })
  })

  it('accepts a member connecting', async () => {
    const result = await authorizerFor(worldWithMember())(eventOf(MEMBER_TOKEN, 'EVENT_CONNECT'))

    expect(result.isAuthorized).toBe(true)
  })

  it('accepts a member for each stream of its own household', async () => {
    const authorize = authorizerFor(worldWithMember())

    for (const stream of ['docs', 'presence', 'entities', 'notices']) {
      const result = await authorize(
        eventOf(MEMBER_TOKEN, 'EVENT_SUBSCRIBE', `/household/${SEGMENT_A}/${stream}`),
      )
      expect(result.isAuthorized).toBe(true)
    }
  })

  it('accepts the wildcard channel of its own household', async () => {
    const result = await authorizerFor(worldWithMember())(
      eventOf(MEMBER_TOKEN, 'EVENT_SUBSCRIBE', `/household/${SEGMENT_A}/*`),
    )

    expect(result.isAuthorized).toBe(true)
  })

  it.each([
    `/household/${SEGMENT_A}/other`,
    `/household/${SEGMENT_A}/docs/extra`,
    `/household/${SEGMENT_A}`,
    `/household/${SEGMENT_A}x/docs`,
    `/other/${SEGMENT_A}/docs`,
  ])('refuses a subscribe to the unknown channel %s', async (channel) => {
    const result = await authorizerFor(worldWithMember())(
      eventOf(MEMBER_TOKEN, 'EVENT_SUBSCRIBE', channel),
    )

    expect(result.isAuthorized).toBe(false)
  })

  it('accepts the hh-ULID form of the household and refuses the hh_ULID form', async () => {
    const authorize = authorizerFor(worldWithMember())

    const dashed = await authorize(
      eventOf(MEMBER_TOKEN, 'EVENT_SUBSCRIBE', `/household/${SEGMENT_A}/docs`),
    )
    const underscored = await authorize(
      eventOf(MEMBER_TOKEN, 'EVENT_SUBSCRIBE', `/household/${HOUSEHOLD_A}/docs`),
    )

    expect([dashed.isAuthorized, underscored.isAuthorized]).toEqual([true, false])
  })

  it('refuses a publish to the docs stream', async () => {
    const result = await authorizerFor(worldWithMember())(
      eventOf(MEMBER_TOKEN, 'EVENT_PUBLISH', `/household/${SEGMENT_A}/docs`),
    )

    expect(result.isAuthorized).toBe(false)
  })

  it('accepts a publish to the presence stream', async () => {
    const result = await authorizerFor(worldWithMember())(
      eventOf(MEMBER_TOKEN, 'EVENT_PUBLISH', `/household/${SEGMENT_A}/presence`),
    )

    expect(result.isAuthorized).toBe(true)
  })

  it('refuses an unknown operation', async () => {
    const result = await authorizerFor(worldWithMember())(
      eventOf(MEMBER_TOKEN, 'EVENT_DISCONNECT', `/household/${SEGMENT_A}/docs`),
    )

    expect(result.isAuthorized).toBe(false)
  })

  it('returns ttlOverride 60 and the principal context for an authorised request', async () => {
    const result = await authorizerFor(worldWithMember())(eventOf(MEMBER_TOKEN, 'EVENT_CONNECT'))

    expect(result).toEqual({
      isAuthorized: true,
      ttlOverride: 60,
      handlerContext: {
        householdId: HOUSEHOLD_A,
        principalKind: 'member',
        principalId: `mem_${MEMBER_JWT}`,
      },
    })
  })

  it('accepts a device for its own household', async () => {
    const world = makeWorld()
    addDevice(world, 'secret1', { deviceId: 'dev_1', householdId: HOUSEHOLD_A, revokedAt: null })

    const result = await authorizerFor(world)(
      eventOf('Device fhd_secret1', 'EVENT_SUBSCRIBE', `/household/${SEGMENT_A}/docs`),
    )

    expect(result.handlerContext).toEqual({
      householdId: HOUSEHOLD_A,
      principalKind: 'device',
      principalId: 'dev_1',
    })
  })

  it('rejects a revoked device', async () => {
    const world = makeWorld()
    addDevice(world, 'secret1', {
      deviceId: 'dev_1',
      householdId: HOUSEHOLD_A,
      revokedAt: '2026-12-31T00:00:00.000Z',
    })

    const result = await authorizerFor(world)(eventOf('Device fhd_secret1', 'EVENT_CONNECT'))

    expect(result.isAuthorized).toBe(false)
  })

  it('rejects an unknown device', async () => {
    const result = await authorizerFor(makeWorld())(eventOf('Device fhd_nope', 'EVENT_CONNECT'))

    expect(result.isAuthorized).toBe(false)
  })

  it('rejects a device whose household id is malformed', async () => {
    const world = makeWorld()
    addDevice(world, 'secret1', { deviceId: 'dev_1', householdId: 'bad', revokedAt: null })

    const result = await authorizerFor(world)(
      eventOf('Device fhd_secret1', 'EVENT_SUBSCRIBE', '/household/bad/docs'),
    )

    expect(result.isAuthorized).toBe(false)
  })

  it('rejects when the device lookup fails', async () => {
    const world = makeWorld()
    const authorize = createRealtimeAuthorizer({
      ...depsOf(world),
      lookupDevice: () => Promise.reject(new Error('boom')),
    })

    const result = await authorize(eventOf('Device fhd_secret1', 'EVENT_CONNECT'))

    expect(result.isAuthorized).toBe(false)
  })

  it('logs the decision without the token', async () => {
    const world = worldWithMember()

    await authorizerFor(world)(eventOf(MEMBER_TOKEN, 'EVENT_CONNECT'))

    expect(JSON.stringify(world.logs)).not.toContain(MEMBER_JWT)
    expect(world.logs).toEqual([
      {
        level: 'info',
        requestId: 'req-1',
        householdId: HOUSEHOLD_A,
        route: 'EVENT_CONNECT',
        code: 'AUTHORIZED',
      },
    ])
  })
})
