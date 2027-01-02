export const SIGN_IN_PROVIDERS = ['google', 'apple', 'microsoft'] as const

export type SignInProvider = (typeof SIGN_IN_PROVIDERS)[number]
