import { GetCommand } from '@aws-sdk/lib-dynamodb'
import type { DbContext } from '@family-hub/db'
import { beforeEach, describe, expect, it } from 'vitest'
import { seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { errorOf } from '../testing/docs-request'
import { createFakeIdentityProvider } from '../testing/fake-identity-provider'
import { seedOpenInvite, send } from '../testing/invite-request'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const identity = createFakeIdentityProvider()
const PROFILE = { profile: { displayName: 'Sam', colour: '#a83412' } }

function failingReadOf(context: DbContext, inviteId: string): DbContext {
  const client = new Proxy(context.client, {
    get(target, property, receiver): unknown {
      if (property !== 'send') return Reflect.get(target, property, receiver)
      return (command: unknown): Promise<unknown> => {
        const key: unknown = command instanceof GetCommand ? command.input.Key?.['sk'] : null
        if (key === `INVITE#${inviteId}`) {
          return Promise.reject(new Error('ProvisionedThroughputExceededException'))
        }
        const result: unknown = Reflect.apply(Reflect.get(target, 'send'), target, [command])
        return Promise.resolve(result)
      }
    },
  })
  return { ...context, client }
}

function accept(
  app: ReturnType<typeof createTestApp>['app'],
  token: string,
  login: string,
): Promise<Response> | Response {
  return send(app, 'POST', `/api/invites/${token}/accept`, { token: login, body: PROFILE })
}

describe('F5 invite accept protects existing logins', () => {
  beforeEach(() => {
    identity.calls.length = 0
  })

  it('keeps the login and answers 500 when the earlier invite cannot be read', async () => {
    const earlier = await seedOpenInvite(db, world.b.householdId, world.b.memberIds.adult ?? '')
    const { token } = await seedOpenInvite(db, world.a.householdId, world.a.memberIds.adult ?? '')
    identity.users.set('transient.one', {
      sub: 'transient-1',
      inviteRef: `${world.b.householdId}/${earlier.invite.id}`,
      password: '',
      permanent: true,
    })
    const { app } = createTestApp(failingReadOf(db, earlier.invite.id), { identity })

    const response = await accept(app, token, 'test-token-transient-1~transient.one')

    expect(response.status).toBe(500)
    expect(identity.users.has('transient.one')).toBe(true)
    expect(identity.calls).not.toContain('delete')
  })

  it('keeps the login of a member who opens a second invite link', async () => {
    const used = await seedOpenInvite(db, world.b.householdId, world.b.memberIds.adult ?? '', {
      status: 'used',
    })
    const { token } = await seedOpenInvite(db, world.a.householdId, world.a.memberIds.adult ?? '')
    const memberToken = world.b.tokens.adult ?? ''
    const username = memberToken.replace('test-token-', '')
    identity.users.set(username, {
      sub: username,
      inviteRef: `${world.b.householdId}/${used.invite.id}`,
      password: '',
      permanent: true,
    })
    const { app } = createTestApp(db, { identity })

    const response = await accept(app, token, memberToken)

    expect(response.status).toBe(409)
    expect((await errorOf(response)).code).toBe('HOUSEHOLD_EXISTS')
    expect(identity.users.has(username)).toBe(true)
    expect(identity.calls).not.toContain('delete')
  })

  it('deletes the login and answers 410 when the earlier invite reference is malformed', async () => {
    const { token } = await seedOpenInvite(db, world.a.householdId, world.a.memberIds.adult ?? '')
    identity.users.set('garbled.one', {
      sub: 'garbled-1',
      inviteRef: 'not-a-reference',
      password: '',
      permanent: true,
    })
    const { app } = createTestApp(db, { identity })

    const response = await accept(app, token, 'test-token-garbled-1~garbled.one')

    expect(response.status).toBe(410)
    expect(identity.users.has('garbled.one')).toBe(false)
  })
})
