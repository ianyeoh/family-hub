import type { Clock } from '@family-hub/core'
import type { DbContext } from '@family-hub/db'
import type { PublishDocUpdate } from '../realtime/doc-update-message'
import type { PublishEntityChanged } from '../realtime/entity-changed-message'

export interface ProjectorLog {
  level: 'info' | 'warn' | 'error'
  householdId: string
  docId: string
  seq: number
  code: string
  eventId?: string
}

export interface ProjectorDependencies {
  db: DbContext
  clock: Clock
  writeLog: (entry: ProjectorLog) => void
  publishDocUpdate: PublishDocUpdate
  publishEntityChanged: PublishEntityChanged
}
