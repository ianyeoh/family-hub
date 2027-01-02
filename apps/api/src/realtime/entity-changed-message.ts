import type { EntityChangedPayload } from './realtime-message'

export interface EntityChangedMessage extends EntityChangedPayload {
  householdId: string
}

export type PublishEntityChanged = (message: EntityChangedMessage) => Promise<void>
