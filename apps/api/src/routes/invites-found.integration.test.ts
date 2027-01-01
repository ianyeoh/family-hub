import { putFoundInvite, findFoundInviteByUsername } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { hashInviteToken } from '../invites/invite-secrets'
import { createTestDb } from '../testing/create-test-db'
import { createFakeIdentityProvider } from '../testing/fake-identity-provider'
import { send } from '../testing/invite-request'
import { createTestApp } from '../testing/test-app'
import { buildFoundInvite } from '../testing/build-found-invite'

const db = await createTestDb()
const identity = createFakeIdentityProvider()
const { app } = createTestApp(db, { identity })
async function join(token: string, username: string): Promise<Response> {
  return await send(app, 'POST', `/api/invites/${token}/join`, { body: { username } })
}

describe('kind found', () => {
  it('claims a found invite and finds it by the claimant username', async () => {
    const { token, invite } = buildFoundInvite()
    await putFoundInvite(db, null, invite)

    const response = await join(token, 'founder.one')

    expect(response.status).toBe(200)
    expect(identity.users.get('founder.one')?.inviteRef).toBe(`found/${hashInviteToken(token)}`)
    expect(await findFoundInviteByUsername(db, 'founder.one')).toMatchObject({
      status: 'claimed',
      claimantSub: 'sub-founder_one',
    })
  })
})
