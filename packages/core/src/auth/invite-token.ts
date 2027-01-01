const INVITE_TOKEN = /^[A-Za-z0-9_-]{43}$/

export function isInviteToken(value: string): boolean {
  return INVITE_TOKEN.test(value)
}
