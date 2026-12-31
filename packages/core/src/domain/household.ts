import type { IsoInstant } from './clock'
import type { HouseholdId } from './ids'
import type { TimeZoneId } from './time-zone-id'

export interface Household {
  id: HouseholdId
  name: string
  homeTz: TimeZoneId
  weekStartsOn: 0 | 1
  createdAt: IsoInstant
  deleteRequestedAt: IsoInstant | null
  purgeAt: IsoInstant | null
}
