import type { Profile } from '../domain/profile'
import { buildMember } from './build-member'

export function buildProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    memberId: buildMember().id,
    displayName: 'Alex',
    colour: '#2d5d9a',
    avatarKey: null,
    hasPin: false,
    ...overrides,
  }
}
