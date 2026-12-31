import { AppError } from '@family-hub/core'

const SHA256_HEX = /^[0-9a-f]{64}$/

function invalid(path: string): never {
  throw new AppError('VALIDATION_FAILED', [{ path, issue: 'invalid_key_part' }])
}

export function requireUserId(userId: string): string {
  return userId === '' ? invalid('userId') : userId
}

export function requireTokenHash(tokenHash: string): string {
  return SHA256_HEX.test(tokenHash) ? tokenHash : invalid('tokenHash')
}
