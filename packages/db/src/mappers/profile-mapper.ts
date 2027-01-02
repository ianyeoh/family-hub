import { isMemberId, type Profile } from '@family-hub/core'
import { readNullableString, readOf, readString, type Item } from './item-fields'

export function mapProfile(item: Item): Profile {
  return {
    memberId: readOf(item, 'memberId', isMemberId),
    displayName: readString(item, 'displayName'),
    colour: readString(item, 'colour'),
    avatarKey: readNullableString(item, 'avatarKey'),
    hasPin: typeof item['pinHash'] === 'string',
  }
}
