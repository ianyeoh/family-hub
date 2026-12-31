import { InvalidEntityIdError } from './invalid-entity-id-error'
import { isEntityId } from './entity-id'

const HOUSEHOLD_PREFIX = 'hh'
const SEGMENT_LEAD = `${HOUSEHOLD_PREFIX}-`

export function toChannelSegment(householdId: string): string {
  if (!isEntityId(HOUSEHOLD_PREFIX, householdId)) {
    throw new InvalidEntityIdError(HOUSEHOLD_PREFIX, householdId)
  }
  return `${SEGMENT_LEAD}${householdId.slice(SEGMENT_LEAD.length)}`
}

export function fromChannelSegment(segment: string): string | null {
  if (!segment.startsWith(SEGMENT_LEAD)) return null
  const householdId = `${HOUSEHOLD_PREFIX}_${segment.slice(SEGMENT_LEAD.length)}`
  return isEntityId(HOUSEHOLD_PREFIX, householdId) ? householdId : null
}
