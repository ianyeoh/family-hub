import { isEntityId, type SharedDocument } from '@family-hub/core'
import { listKey } from '../keys/list-key'
import type { DocumentProjector, DocumentProjectorInput } from './document-projector'

export function openItemCount(document: SharedDocument): number {
  return document.readListItems().filter((item) => !item.done && !item.deleted).length
}

export function openItemCountChanged(input: DocumentProjectorInput): boolean {
  return openItemCount(input.before) !== openItemCount(input.after)
}

export const listProjector: DocumentProjector = (input) => {
  if (!isEntityId('lst', input.docId) || !openItemCountChanged(input)) return []
  return [
    {
      Update: {
        Key: listKey(input.householdId, input.docId),
        UpdateExpression: 'SET openItemCount = :count',
        ConditionExpression: 'attribute_exists(pk)',
        ExpressionAttributeValues: { ':count': openItemCount(input.after) },
      },
    },
  ]
}
