import { t, type MessageKey, type SignInProvider } from '@family-hub/core'
import type { ReactElement } from 'react'
import { PROVIDER_MARKS } from './provider-marks'

export type ProviderEntry = {
  label: string
  Mark: () => ReactElement
  signIn: () => Promise<void>
}

const LABEL_KEYS: Record<SignInProvider, MessageKey> = {
  google: 'auth.continueWith.google',
  apple: 'auth.continueWith.apple',
  microsoft: 'auth.continueWith.microsoft',
}

function signInWithHostedLogin(): Promise<void> {
  return Promise.reject(new Error('Federated sign-in is not built'))
}

export function providerEntry(provider: SignInProvider): ProviderEntry {
  return {
    label: t(LABEL_KEYS[provider]),
    Mark: PROVIDER_MARKS[provider],
    signIn: signInWithHostedLogin,
  }
}
