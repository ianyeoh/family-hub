import { householdPartition } from './household-key'
import { requireUserId } from './require-key-part'

export interface UserIndexKey {
  gsi1pk: string
  gsi1sk: string
}

export function userIndexPartition(userId: string): string {
  return `USER#${requireUserId(userId)}`
}

export function userIndexKey(userId: string, householdId: string): UserIndexKey {
  return { gsi1pk: userIndexPartition(userId), gsi1sk: householdPartition(householdId) }
}
