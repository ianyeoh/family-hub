import type { Clock } from '@family-hub/core'
import type { DocCompactedMessage } from '../jobs/doc-compact'
import type { EntityChangedMessage } from './entity-changed-message'
import type { DocUpdateMessage, PublishContext, PublishDocUpdate } from './doc-update-message'
import type {
  DocCompactedPayload,
  DocUpdatePayload,
  EntityChangedPayload,
  RealtimeMessage,
  RealtimeStream,
} from './realtime-message'

export interface PublishRequest {
  householdId: string
  stream: RealtimeStream
  message: RealtimeMessage<string, unknown>
  requestId?: string | undefined
}

export interface RealtimePublisherDependencies {
  publish: (request: PublishRequest) => Promise<void>
  clock: Clock
  newMessageId: () => string
}

export interface RealtimePublishers {
  publishDocUpdate: PublishDocUpdate
  publishDocCompacted: (message: DocCompactedMessage) => Promise<void>
  publishEntityChanged: (message: EntityChangedMessage) => Promise<void>
}

export function createRealtimePublishers(
  dependencies: RealtimePublisherDependencies,
): RealtimePublishers {
  const { publish, clock, newMessageId } = dependencies
  function envelope<TType extends string, TPayload>(
    householdId: string,
    type: TType,
    payload: TPayload,
  ): RealtimeMessage<TType, TPayload> {
    return { v: 1, id: newMessageId(), type, at: clock.now(), hhId: householdId, payload }
  }
  async function publishDocUpdate(
    message: DocUpdateMessage,
    context?: PublishContext,
  ): Promise<void> {
    const { householdId, ...payload } = message
    const body: DocUpdatePayload = payload
    await publish({
      householdId,
      stream: 'docs',
      requestId: context?.requestId,
      message: envelope(householdId, 'doc.update', body),
    })
  }
  async function publishDocCompacted(message: DocCompactedMessage): Promise<void> {
    const { householdId, ...payload } = message
    const body: DocCompactedPayload = payload
    await publish({
      householdId,
      stream: 'docs',
      requestId: undefined,
      message: envelope(householdId, 'doc.compacted', body),
    })
  }
  async function publishEntityChanged(message: EntityChangedMessage): Promise<void> {
    const { householdId, ...payload } = message
    const body: EntityChangedPayload = payload
    await publish({
      householdId,
      stream: 'entities',
      requestId: undefined,
      message: envelope(householdId, 'entity.changed', body),
    })
  }
  return { publishDocUpdate, publishDocCompacted, publishEntityChanged }
}
