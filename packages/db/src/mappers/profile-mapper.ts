import {
  isMemberId,
  MEMBER_COLOUR_PATTERN,
  type MemberColour,
  type Profile,
} from '@family-hub/core'
import { readNullableString, readOf, readString, type Item } from './item-fields'

function isColourValue(value: string): value is MemberColour {
  return MEMBER_COLOUR_PATTERN.test(value)
}

export function mapProfile(item: Item): Profile {
  return {
    memberId: readOf(item, 'memberId', isMemberId),
    displayName: readString(item, 'displayName'),
    colour: readOf(item, 'colour', isColourValue),
    avatarKey: readNullableString(item, 'avatarKey'),
    hasPin: typeof item['pinHash'] === 'string',
  }
}
