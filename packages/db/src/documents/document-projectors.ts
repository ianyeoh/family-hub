import { isEntityId } from '@family-hub/core'
import type { DocumentProjector } from './document-projector'
import { listProjector } from './list-projector'

export function projectorsFor(docId: string): DocumentProjector[] {
  return isEntityId('lst', docId) ? [listProjector] : []
}
