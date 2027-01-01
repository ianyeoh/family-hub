import type { IsoInstant } from '@family-hub/core'

export type RealtimeStream = 'docs' | 'presence' | 'entities' | 'notices'

export interface RealtimeMessage<TType extends string, TPayload> {
  v: 1
  id: string
  type: TType
  at: IsoInstant
  hhId: string
  payload: TPayload
}

export interface DocUpdatePayload {
  docId: string
  seq: number
  update: string | null
  byMemberId: string | null
  clientId: string
}

export interface DocCompactedPayload {
  docId: string
  snapshotSeq: number
}

export interface EntityChangedPayload {
  entity: 'household' | 'member' | 'profile' | 'list' | 'device' | 'connection'
  id: string
  change: 'created' | 'updated' | 'deleted'
}
