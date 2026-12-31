export type AuthFailureKind =
  | 'wrong'
  | 'locked'
  | 'tempExpired'
  | 'invalidPassword'
  | 'offline'
  | 'unavailable'
  | 'sessionEnded'
  | 'failed'

const LOCKED_NAMES = [
  'TooManyRequestsException',
  'LimitExceededException',
  'TooManyFailedAttemptsException',
]

function readField(error: unknown, field: 'name' | 'message'): string {
  if (typeof error !== 'object' || error === null) return ''
  const value: unknown = Reflect.get(error, field)
  return typeof value === 'string' ? value : ''
}

function readStatus(error: unknown): number {
  if (typeof error !== 'object' || error === null) return 0
  const value: unknown = Reflect.get(error, 'statusCode')
  return typeof value === 'number' ? value : 0
}

function classifyNotAuthorized(message: string): AuthFailureKind {
  if (message.includes('Password attempts exceeded')) return 'locked'
  if (message.includes('Temporary password has expired')) return 'tempExpired'
  if (message.startsWith('Refresh Token')) return 'sessionEnded'
  return 'wrong'
}

export function classifyAuthError(error: unknown): AuthFailureKind {
  const name = readField(error, 'name')
  if (name === 'NotAuthorizedException') return classifyNotAuthorized(readField(error, 'message'))
  if (name === 'UserNotFoundException') return 'wrong'
  if (LOCKED_NAMES.includes(name)) return 'locked'
  if (name === 'InvalidPasswordException') return 'invalidPassword'
  if (name === 'NetworkError') return 'offline'
  if (readStatus(error) >= 500) return 'unavailable'
  return 'failed'
}
