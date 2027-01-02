import type { HouseholdResponse } from '@family-hub/core'
import { toMemberId } from '@family-hub/core'
import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { appRoutes } from '../../routes'
import { createFakeTokenStore } from '../../testing/fake-token-store'
import { DEFAULT_HOUSEHOLD, HOUSEHOLD_SESSION, renderApp } from '../../testing/render-app'

afterEach(cleanup)

const OWN_ID = DEFAULT_HOUSEHOLD.members[0]?.member.id ?? toMemberId('mem_none')

function showHome(household: HouseholdResponse): void {
  const tokens = createFakeTokenStore()
  tokens.restoreOutcome = 'signedIn'
  renderApp({
    routes: appRoutes,
    path: '/',
    tokens,
    session: { ...HOUSEHOLD_SESSION, memberId: OWN_ID },
    api: { getHousehold: () => Promise.resolve(household) },
  })
}

describe('FH-43 home with one member', () => {
  it('shows the profile card and Add people', async () => {
    showHome(DEFAULT_HOUSEHOLD)

    expect(await screen.findByRole('heading', { level: 1, name: 'Smith home' })).toBeTruthy()
    expect(screen.getByText('Ana')).toBeTruthy()
    expect(screen.getByText('Adult, you')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Add people' })).toBeTruthy()
  })

  it('labels a child member as Child without you', async () => {
    const [own] = DEFAULT_HOUSEHOLD.members
    if (own === undefined) throw new Error('no member')
    const otherId = toMemberId('mem_01JA0000000000000000000001')
    showHome({
      ...DEFAULT_HOUSEHOLD,
      members: [
        own,
        {
          member: { ...own.member, id: otherId, userId: null, role: 'child' },
          profile: { ...own.profile, memberId: otherId, displayName: 'Bo' },
        },
      ],
    })

    expect(await screen.findByText('Child')).toBeTruthy()
    expect(screen.getByText('Adult, you')).toBeTruthy()
  })
})
