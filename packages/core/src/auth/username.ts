import { FEDERATED_USERNAME_PREFIXES } from '../config/invite'

export type UsernameProblem = 'length' | 'characters' | 'federated_prefix'

const USERNAME = /^[A-Za-z0-9._-]{3,32}$/
const LENGTH = /^.{3,32}$/u

export function checkUsername(username: string): UsernameProblem | null {
  if (!LENGTH.test(username)) return 'length'
  if (!USERNAME.test(username)) return 'characters'
  const lower = username.toLowerCase()
  const federated = FEDERATED_USERNAME_PREFIXES.some((prefix) =>
    lower.startsWith(prefix.toLowerCase()),
  )
  return federated ? 'federated_prefix' : null
}
