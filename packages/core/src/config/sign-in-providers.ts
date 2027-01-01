export const SIGN_IN_PROVIDERS = ['google', 'apple', 'microsoft'] as const

export type SignInProvider = (typeof SIGN_IN_PROVIDERS)[number]

function isSignInProvider(value: unknown): value is SignInProvider {
  return SIGN_IN_PROVIDERS.some((provider) => provider === value)
}

export function parseSignInProviders(value: unknown): SignInProvider[] {
  if (!Array.isArray(value)) throw new Error('Invalid signInProviders: not a list')
  const providers: SignInProvider[] = []
  for (const entry of value) {
    if (!isSignInProvider(entry)) throw new Error('Invalid signInProviders: unknown provider')
    if (providers.includes(entry)) throw new Error('Invalid signInProviders: duplicate provider')
    providers.push(entry)
  }
  return providers
}
