import { ScanCommand } from '@aws-sdk/lib-dynamodb'
import { claimInvite, confirmClaim, findMembershipByUserId } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { seedTwoHouseholds } from '../isolation/two-households'
import { newInviteToken } from '../invites/invite-secrets'
import { createFakeFederatedDirectory, type FakeLogin } from '../testing/fake-federated-directory'
import { NOW, seedOpenInvite } from '../testing/invite-request'
import { createTestDb } from '../testing/create-test-db'
import {
  FederatedRefusal,
  INVITE_REQUIRED_MESSAGE,
  VERIFIED_EMAIL_REQUIRED_MESSAGE,
  linkFederatedSignIn,
  type FederatedSignIn,
} from './link-federated-sign-in'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const clock = { now: (): string => NOW }

function login(overrides: Partial<FakeLogin> = {}): FakeLogin {
  return {
    username: 'maria',
    sub: 'a-member',
    email: 'maria@example.com',
    emailVerified: true,
    links: [],
    ...overrides,
  }
}

function signIn(overrides: Partial<FederatedSignIn> = {}): FederatedSignIn {
  return {
    provider: 'Google',
    subject: 'g-1001',
    email: 'maria@example.com',
    emailVerified: true,
    inviteToken: null,
    ...overrides,
  }
}

async function tableItems(): Promise<Record<string, unknown>[]> {
  const out = await db.client.send(new ScanCommand({ TableName: db.tableName }))
  return out.Items ?? []
}

async function refusalOf(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  )
  expect(error).toBeInstanceOf(FederatedRefusal)
  return error instanceof FederatedRefusal ? error.message : ''
}

describe('linkFederatedSignIn', () => {
  it('links a Google sign-in to the login with the same verified email and returns its sub', async () => {
    const directory = createFakeFederatedDirectory([login()])

    const result = await linkFederatedSignIn({ directory, dbContext: db, clock }, signIn())

    expect(result).toEqual({ sub: 'a-member' })
    expect(directory.logins[0]?.links).toEqual([{ provider: 'Google', subject: 'g-1001' }])
    expect(directory.logins).toHaveLength(1)
  })

  it('matches the email without regard to case', async () => {
    const directory = createFakeFederatedDirectory([login()])

    const result = await linkFederatedSignIn(
      { directory, dbContext: db, clock },
      signIn({ email: 'Maria@Example.com' }),
    )

    expect(result.sub).toBe('a-member')
  })

  it('creates no second USER# index item and no second MEMBER item', async () => {
    const before = await tableItems()
    const directory = createFakeFederatedDirectory([login()])

    await linkFederatedSignIn({ directory, dbContext: db, clock }, signIn())

    const after = await tableItems()
    expect(after).toHaveLength(before.length)
    const members = after.filter((item) => item['entity'] === 'member')
    const userIds = members.map((item) => item['userId'])
    expect(new Set(userIds).size).toBe(userIds.length)
    const membership = await findMembershipByUserId(db, 'a-member')
    expect(membership?.memberId).toBe(world.a.memberIds.member)
  })

  it('refuses a sign-in that matches no login with the invite message and links nothing', async () => {
    const directory = createFakeFederatedDirectory([login()])

    const message = await refusalOf(
      linkFederatedSignIn(
        { directory, dbContext: db, clock },
        signIn({ email: 'stranger@example.com' }),
      ),
    )

    expect(message).toBe('Ask an admin to invite you.')
    expect(message).toBe(INVITE_REQUIRED_MESSAGE)
    expect(directory.calls).not.toContain('link')
  })

  it('does not match a login whose email is not verified', async () => {
    const directory = createFakeFederatedDirectory([login({ emailVerified: false })])

    const message = await refusalOf(
      linkFederatedSignIn({ directory, dbContext: db, clock }, signIn()),
    )

    expect(message).toBe(INVITE_REQUIRED_MESSAGE)
    expect(directory.logins[0]?.links).toEqual([])
  })

  it('refuses when two logins share the email', async () => {
    const directory = createFakeFederatedDirectory([
      login(),
      login({ username: 'maria2', sub: 'a-admin' }),
    ])

    const message = await refusalOf(
      linkFederatedSignIn({ directory, dbContext: db, clock }, signIn()),
    )

    expect(message).toBe(INVITE_REQUIRED_MESSAGE)
    expect(directory.calls).not.toContain('link')
  })

  it.each([
    ['has no email', { email: null }],
    ['has an unverified email', { emailVerified: false }],
  ])(
    'refuses a provider sign-in that %s and asks for a verified email',
    async (_name, overrides) => {
      const directory = createFakeFederatedDirectory([login()])

      const message = await refusalOf(
        linkFederatedSignIn({ directory, dbContext: db, clock }, signIn(overrides)),
      )

      expect(message).toBe(VERIFIED_EMAIL_REQUIRED_MESSAGE)
      expect(directory.calls).toEqual([])
    },
  )

  it('refuses a provider that is not allowed', async () => {
    const directory = createFakeFederatedDirectory([login()])

    const message = await refusalOf(
      linkFederatedSignIn({ directory, dbContext: db, clock }, signIn({ provider: 'Facebook' })),
    )

    expect(message).toBe(INVITE_REQUIRED_MESSAGE)
    expect(directory.calls).toEqual([])
  })

  it('accepts a second link attempt for the same Google account without a duplicate link', async () => {
    const directory = createFakeFederatedDirectory([login()])
    const deps = { directory, dbContext: db, clock }

    const first = await linkFederatedSignIn(deps, signIn())
    const second = await linkFederatedSignIn(deps, signIn())

    expect(second).toEqual(first)
    expect(directory.logins[0]?.links).toHaveLength(1)
  })

  it('links a second Google account to the same login', async () => {
    const directory = createFakeFederatedDirectory([login()])
    const deps = { directory, dbContext: db, clock }

    await linkFederatedSignIn(deps, signIn())
    await linkFederatedSignIn(deps, signIn({ subject: 'g-2002' }))

    expect(directory.logins[0]?.links).toHaveLength(2)
    expect(directory.logins).toHaveLength(1)
  })

  describe('with an invite token', () => {
    async function joined(
      overrides = {},
    ): Promise<{ token: string; directory: ReturnType<typeof createFakeFederatedDirectory> }> {
      const { token, invite } = await seedOpenInvite(
        db,
        world.a.householdId,
        world.a.memberIds.admin ?? '',
        overrides,
      )
      await claimInvite(db, world.a.householdId, invite, { username: 'newcomer', now: NOW })
      await confirmClaim(db, world.a.householdId, invite, {
        claimedAt: NOW,
        sub: 'sub-newcomer',
      })
      const directory = createFakeFederatedDirectory([
        login({ username: 'newcomer', sub: 'sub-newcomer', email: 'other@example.com' }),
      ])
      return { token, directory }
    }

    it('links the Google account to the login the invite created and returns its sub', async () => {
      const { token, directory } = await joined()

      const result = await linkFederatedSignIn(
        { directory, dbContext: db, clock },
        signIn({ email: 'newcomer@example.com', inviteToken: token }),
      )

      expect(result).toEqual({ sub: 'sub-newcomer' })
      expect(directory.logins[0]?.links).toEqual([{ provider: 'Google', subject: 'g-1001' }])
    })

    it('refuses a token whose invite was not joined yet', async () => {
      const { token } = await seedOpenInvite(db, world.a.householdId, world.a.memberIds.admin ?? '')
      const directory = createFakeFederatedDirectory([])

      const message = await refusalOf(
        linkFederatedSignIn(
          { directory, dbContext: db, clock },
          signIn({ email: 'newcomer@example.com', inviteToken: token }),
        ),
      )

      expect(message).toBe(INVITE_REQUIRED_MESSAGE)
      expect(directory.calls).not.toContain('link')
    })

    it('refuses an expired invite', async () => {
      const { token, directory } = await joined({ expiresAt: '2025-12-31T00:00:00.000Z' })

      const message = await refusalOf(
        linkFederatedSignIn(
          { directory, dbContext: db, clock },
          signIn({ email: 'newcomer@example.com', inviteToken: token }),
        ),
      )

      expect(message).toBe(INVITE_REQUIRED_MESSAGE)
    })

    it('refuses an unknown or malformed token', async () => {
      const directory = createFakeFederatedDirectory([])

      for (const inviteToken of [newInviteToken(), 'short']) {
        const message = await refusalOf(
          linkFederatedSignIn(
            { directory, dbContext: db, clock },
            signIn({ email: 'newcomer@example.com', inviteToken }),
          ),
        )
        expect(message).toBe(INVITE_REQUIRED_MESSAGE)
      }
    })
  })
})
