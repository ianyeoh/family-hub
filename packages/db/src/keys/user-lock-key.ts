import type { ItemKey } from './household-key'
import { requireUserId } from './require-key-part'

export function userLockKey(userId: string): ItemKey {
  return { pk: `USER#${requireUserId(userId)}`, sk: 'HOUSEHOLD' }
}
