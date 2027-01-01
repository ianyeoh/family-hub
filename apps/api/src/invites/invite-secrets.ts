import { createHash, randomBytes } from 'node:crypto'

const TOKEN_BYTES = 32
const PASSWORD_BYTES = 24

export function newInviteToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url')
}

export function hashInviteToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function newTemporaryPassword(): string {
  return randomBytes(PASSWORD_BYTES).toString('base64url')
}
