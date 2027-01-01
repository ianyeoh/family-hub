import type { SignInProvider } from '@family-hub/core'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { SignInResult } from '../../auth/use-session'
import { SignInScreen, type SignInScreenProps } from './sign-in-screen'

type Overrides = Partial<SignInScreenProps>

type Calls = { signIn: [string, string][]; newPassword: string[]; provider: SignInProvider[] }

function mount(overrides: Overrides = {}, answers: SignInResult[] = []): Calls {
  const calls: Calls = { signIn: [], newPassword: [], provider: [] }
  const next = (): SignInResult => answers.shift() ?? { step: 'session' }
  render(
    <SignInScreen
      providers={[]}
      notice={null}
      isOnline
      onSignIn={(username, password) => {
        calls.signIn.push([username, password])
        return Promise.resolve(next())
      }}
      onNewPassword={(password) => {
        calls.newPassword.push(password)
        return Promise.resolve(next())
      }}
      onProvider={(provider) => {
        calls.provider.push(provider)
        return Promise.resolve()
      }}
      {...overrides}
    />,
  )
  return calls
}

function fieldValue(label: string): string {
  const field = screen.getByLabelText(label)
  return field instanceof HTMLInputElement ? field.value : ''
}

function typeInto(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function submit(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

function fillAndSubmit(username: string, password: string): void {
  typeInto('Username', username)
  typeInto('Password', password)
  submit()
}

describe('FH-41 sign-in screen', () => {
  afterEach(cleanup)

  it('shows the heading, the two fields and one Sign in button', () => {
    mount()

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to Family Hub' })).toBeTruthy()
    expect(screen.getByLabelText('Username')).toBeTruthy()
    expect(screen.getByLabelText('Password')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy()
  })

  it('sets autocomplete values for a password manager', () => {
    mount()

    expect(screen.getByLabelText('Username').getAttribute('autocomplete')).toBe('username')
    expect(screen.getByLabelText('Password').getAttribute('autocomplete')).toBe('current-password')
  })

  it('sends the typed username and password on submit', async () => {
    const calls = mount()

    fillAndSubmit('Mia', 'a password')

    await waitFor(() => {
      expect(calls.signIn).toEqual([['Mia', 'a password']])
    })
  })

  it('sends no request and shows field errors when both fields are empty', () => {
    const calls = mount()

    submit()

    expect(calls.signIn).toEqual([])
    expect(screen.getByText('Enter your username.')).toBeTruthy()
    expect(screen.getByText('Enter your password.')).toBeTruthy()
  })

  it('shows Wrong username or password, keeps the username and clears the password', async () => {
    mount({}, [{ step: 'failed', failure: 'wrong' }])

    fillAndSubmit('mia', 'nope')

    expect(await screen.findByText('Wrong username or password')).toBeTruthy()
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(fieldValue('Username')).toBe('mia')
    expect(fieldValue('Password')).toBe('')
  })

  it('shows Too many attempts and keeps the button enabled', async () => {
    mount({}, [{ step: 'failed', failure: 'locked' }])

    fillAndSubmit('mia', 'nope')

    expect(await screen.findByText('Too many attempts')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign in' }).hasAttribute('disabled')).toBe(false)
  })

  it('clears the password when sign-in is locked', async () => {
    mount({}, [{ step: 'failed', failure: 'locked' }])

    fillAndSubmit('mia', 'nope')

    await screen.findByText('Too many attempts')
    expect(fieldValue('Password')).toBe('')
  })

  it('clears the password as soon as it is submitted', () => {
    mount({ onSignIn: () => new Promise<SignInResult>(() => undefined) })

    fillAndSubmit('mia', 'pw')

    expect(fieldValue('Password')).toBe('')
  })

  it('shows the temporary password expired callout', async () => {
    mount({}, [{ step: 'failed', failure: 'tempExpired' }])

    fillAndSubmit('mia', 'old')

    expect(await screen.findByText('This temporary password has expired')).toBeTruthy()
  })

  it('shows Signing in and blocks a second submit while the request runs', async () => {
    let finish: (result: SignInResult) => void = () => undefined
    const calls: string[] = []
    mount({
      onSignIn: (username) => {
        calls.push(username)
        return new Promise<SignInResult>((resolve) => {
          finish = resolve
        })
      },
    })

    fillAndSubmit('mia', 'pw')
    const pending = await screen.findByRole('button', { name: 'Signing in' })
    fireEvent.click(pending)

    expect(pending.getAttribute('aria-disabled')).toBe('true')
    expect(calls).toEqual(['mia'])
    finish({ step: 'session' })
  })

  it('shows the sign-in failed state with Try again for any other failure', async () => {
    mount({}, [{ step: 'failed', failure: 'failed' }])

    fillAndSubmit('mia', 'pw')

    expect(await screen.findByRole('heading', { name: 'Sign-in failed' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(fieldValue('Username')).toBe('mia')
  })

  it('disables the button and shows the offline banner when offline', () => {
    mount({ isOnline: false })

    expect(screen.getByText('You are offline')).toBeTruthy()
    expect(screen.getByText('Connect to the internet to sign in.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign in' }).hasAttribute('disabled')).toBe(true)
  })

  it('shows the session ended notice above the form', () => {
    mount({ notice: 'sessionEnded' })

    expect(screen.getByText('Your session ended')).toBeTruthy()
    expect(screen.getByText('Sign in again to continue.')).toBeTruthy()
  })

  it('toggles the password between hidden and shown', () => {
    mount()

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))

    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('text')
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeTruthy()
  })
})

describe('FH-41 sign-in screen providers', () => {
  afterEach(cleanup)

  it('shows no separator and no provider button with 0 providers', () => {
    mount({ providers: [] })

    expect(screen.queryByText('or')).toBeNull()
    expect(screen.queryAllByRole('button', { name: /^Continue with/ })).toHaveLength(0)
  })

  it('shows one separator and one button with 1 provider', () => {
    mount({ providers: ['google'] })

    expect(screen.getAllByText('or')).toHaveLength(1)
    expect(
      screen.getAllByRole('button', { name: /^Continue with/ }).map((button) => button.textContent),
    ).toEqual(['Continue with Google'])
  })

  it('shows one separator and one button per provider in list order with 2 providers', () => {
    mount({ providers: ['microsoft', 'google'] })

    expect(screen.getAllByText('or')).toHaveLength(1)
    expect(
      screen.getAllByRole('button', { name: /^Continue with/ }).map((button) => button.textContent),
    ).toEqual(['Continue with Microsoft', 'Continue with Google'])
  })

  it('shows three provider buttons in list order with 3 providers', () => {
    mount({ providers: ['google', 'apple', 'microsoft'] })

    expect(screen.getAllByRole('button', { name: /^Continue with/ })).toHaveLength(3)
  })

  it('shows a provider button only for providers in the list', () => {
    mount({ providers: ['google'] })

    expect(screen.queryByRole('button', { name: 'Continue with Apple' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Continue with Microsoft' })).toBeNull()
  })

  it('places the separator below the Sign in button', () => {
    mount({ providers: ['google'] })

    const signIn = screen.getByRole('button', { name: 'Sign in' })
    const separator = screen.getByText('or')

    expect(
      signIn.compareDocumentPosition(separator) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('starts the provider sign-in when its button is pressed', async () => {
    const calls = mount({ providers: ['google'] })

    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))

    await waitFor(() => {
      expect(calls.provider).toEqual(['google'])
    })
  })

  it('shows the sign-in failed state when the provider sign-in fails', async () => {
    mount({ providers: ['google'], onProvider: () => Promise.reject(new Error('closed')) })

    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))

    expect(await screen.findByRole('heading', { name: 'Sign-in failed' })).toBeTruthy()
  })
})

describe('FH-41 sign-in screen new password', () => {
  afterEach(cleanup)

  function reachNewPassword(overrides: Overrides = {}): Calls {
    const calls = mount(overrides, [{ step: 'newPassword' }])
    fillAndSubmit('mia', 'temporary')
    return calls
  }

  it('shows Choose a new password after a temporary password login', async () => {
    reachNewPassword()

    expect(await screen.findByRole('heading', { name: 'Choose a new password' })).toBeTruthy()
    expect(screen.getByLabelText('New password').getAttribute('autocomplete')).toBe('new-password')
    expect(screen.getByLabelText('Confirm new password').getAttribute('autocomplete')).toBe(
      'new-password',
    )
    expect(screen.getByRole('button', { name: 'Save password' })).toBeTruthy()
  })

  it('shows Use 12 or more characters for a short password and sends no request', async () => {
    const calls = reachNewPassword()
    await screen.findByRole('heading', { name: 'Choose a new password' })

    typeInto('New password', 'short')
    typeInto('Confirm new password', 'short')
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }))

    expect(screen.getByText('Use 12 or more characters.')).toBeTruthy()
    expect(calls.newPassword).toEqual([])
  })

  it('shows Passwords do not match when the entries differ', async () => {
    const calls = reachNewPassword()
    await screen.findByRole('heading', { name: 'Choose a new password' })

    typeInto('New password', 'a much longer password')
    typeInto('Confirm new password', 'another long password')
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }))

    expect(screen.getByText('Passwords do not match.')).toBeTruthy()
    expect(calls.newPassword).toEqual([])
  })

  it('sends the new password when both entries match', async () => {
    const calls = reachNewPassword()
    await screen.findByRole('heading', { name: 'Choose a new password' })

    typeInto('New password', 'a much longer password')
    typeInto('Confirm new password', 'a much longer password')
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }))

    await waitFor(() => {
      expect(calls.newPassword).toEqual(['a much longer password'])
    })
  })

  it('clears both new password fields once the password is sent', async () => {
    reachNewPassword({ onNewPassword: () => new Promise<SignInResult>(() => undefined) })
    await screen.findByRole('heading', { name: 'Choose a new password' })

    typeInto('New password', 'a much longer password')
    typeInto('Confirm new password', 'a much longer password')
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }))

    expect(fieldValue('New password')).toBe('')
    expect(fieldValue('Confirm new password')).toBe('')
  })

  it('shows the 12 character hint under the new password field', async () => {
    reachNewPassword()
    await screen.findByRole('heading', { name: 'Choose a new password' })

    const form = screen.getByRole('button', { name: 'Save password' }).closest('form')

    expect(within(form ?? document.body).getByText('12 characters or more.')).toBeTruthy()
  })
})
