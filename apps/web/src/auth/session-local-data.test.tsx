import type { ApiClient, SessionResponse } from '@family-hub/api-client'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createFakeTokenStore } from '../testing/fake-token-store'
import { SessionProvider } from './session-provider'
import { useSession, type SessionContextValue } from './use-session'

const SESSION: SessionResponse = {
  userId: 'u1',
  householdId: 'hh_a',
  memberId: 'mem_a',
  role: 'adult',
  permissions: [],
}

const api: ApiClient = {
  getSession: () => Promise.resolve(SESSION),
  createHousehold: () => Promise.reject(new Error('createHousehold not faked')),
  getHousehold: () => Promise.reject(new Error('getHousehold not faked')),
}

let latest: SessionContextValue | null = null

function Probe(): React.JSX.Element {
  latest = useSession()
  return <p>{latest.state.status}</p>
}

function current(): SessionContextValue {
  if (latest === null) throw new Error('no session context')
  return latest
}

function mount(props: {
  clearLocalData?: () => Promise<void>
  claimLocalData?: (owner: { householdId: string; memberId: string }) => Promise<void>
}): void {
  const tokens = createFakeTokenStore()
  tokens.restoreOutcome = 'signedIn'
  render(
    <SessionProvider
      tokens={tokens}
      api={api}
      clearLocalData={props.clearLocalData ?? ((): Promise<void> => Promise.resolve())}
      claimLocalData={props.claimLocalData}
    >
      <Probe />
    </SessionProvider>,
  )
}

describe('FH-48 session local data', () => {
  afterEach(() => {
    cleanup()
    latest = null
  })

  it('claims the local copy for the signed-in household and member', async () => {
    const owners: { householdId: string; memberId: string }[] = []
    mount({
      claimLocalData: (owner) => {
        owners.push(owner)
        return Promise.resolve()
      },
    })

    await screen.findByText('ready')

    expect(owners).toEqual([{ householdId: 'hh_a', memberId: 'mem_a' }])
  })

  it('shows the error state when the local copy cannot be claimed', async () => {
    mount({ claimLocalData: () => Promise.reject(new Error('blocked')) })

    expect(await screen.findByText('error')).toBeTruthy()
  })

  it('rejects sign-out and still signs out when the local copy cannot be cleared', async () => {
    mount({ clearLocalData: () => Promise.reject(new Error('blocked')) })
    await screen.findByText('ready')

    await act(async () => {
      await expect(current().signOut()).rejects.toThrow('blocked')
    })

    expect(current().state).toEqual({ status: 'signedOut', notice: null })
  })
})
