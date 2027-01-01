import type { MemberId } from '@family-hub/core'

export interface DocUpdateMessage {
  householdId: string
  docId: string
  seq: number
  update: string
  byMemberId: MemberId | null
  clientId: string
}

export interface PublishContext {
  requestId: string
}

export type PublishDocUpdate = (
  message: DocUpdateMessage,
  context?: PublishContext,
) => Promise<void>
