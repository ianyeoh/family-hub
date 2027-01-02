import {
  isHouseholdId,
  isMemberId,
  isRole,
  type Household,
  type HouseholdResponse,
  type Member,
  type Profile,
} from '@family-hub/core'

type Fields = Record<string, unknown>

function isRecord(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null
}

function text(fields: Fields, key: string): string | null {
  const value = fields[key]
  return typeof value === 'string' ? value : null
}

function nullableText(fields: Fields, key: string): string | null | undefined {
  const value = fields[key]
  return value === null || typeof value === 'string' ? value : undefined
}

function parseHousehold(value: unknown): Household | null {
  if (!isRecord(value)) return null
  const id = text(value, 'id')
  const name = text(value, 'name')
  const homeTz = text(value, 'homeTz')
  const createdAt = text(value, 'createdAt')
  const deleteRequestedAt = nullableText(value, 'deleteRequestedAt')
  const purgeAt = nullableText(value, 'purgeAt')
  const week = value['weekStartsOn']
  if (id === null || !isHouseholdId(id) || name === null || homeTz === null) return null
  if (createdAt === null || deleteRequestedAt === undefined || purgeAt === undefined) return null
  if (week !== 0 && week !== 1) return null
  return { id, name, homeTz, weekStartsOn: week, createdAt, deleteRequestedAt, purgeAt }
}

function parseMember(value: unknown): Member | null {
  if (!isRecord(value)) return null
  const id = text(value, 'id')
  const householdId = text(value, 'householdId')
  const role = value['role']
  const createdAt = text(value, 'createdAt')
  const userId = nullableText(value, 'userId')
  const removedAt = nullableText(value, 'removedAt')
  if (id === null || !isMemberId(id) || householdId === null || !isHouseholdId(householdId)) {
    return null
  }
  if (!isRole(role) || createdAt === null) return null
  if (userId === undefined || removedAt === undefined) return null
  return { id, householdId, userId, role, createdAt, removedAt }
}

function parseProfile(value: unknown): Profile | null {
  if (!isRecord(value)) return null
  const memberId = text(value, 'memberId')
  const displayName = text(value, 'displayName')
  const colour = text(value, 'colour')
  const avatarKey = nullableText(value, 'avatarKey')
  const hasPin = value['hasPin']
  if (memberId === null || !isMemberId(memberId) || displayName === null) return null
  if (colour === null || avatarKey === undefined || typeof hasPin !== 'boolean') return null
  return { memberId, displayName, colour, avatarKey, hasPin }
}

export function parseHouseholdResponse(value: unknown): HouseholdResponse | null {
  if (!isRecord(value) || !Array.isArray(value['members'])) return null
  const household = parseHousehold(value['household'])
  if (household === null) return null
  const members: HouseholdResponse['members'] = []
  for (const entry of value['members']) {
    if (!isRecord(entry)) return null
    const member = parseMember(entry['member'])
    const profile = parseProfile(entry['profile'])
    if (member === null || profile === null) return null
    members.push({ member, profile })
  }
  return { household, members }
}
