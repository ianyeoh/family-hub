import type { IsoInstant } from './clock'
import type { ListItemId } from './event-id'
import type { MemberId } from './ids'

export interface ListItem {
  id: ListItemId
  title: string
  done: boolean
  doneBy: MemberId | null
  doneAt: IsoInstant | null
  order: string
  notes: string
  createdBy: MemberId
  createdAt: IsoInstant
  lastChangedBy: MemberId | null
  lastChangedAt: IsoInstant
  deleted: boolean
  deletedAt: IsoInstant | null
}
