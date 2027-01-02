import { AppError, isEntityId } from '@family-hub/core'

const USER_ID = /^[A-Za-z0-9_-]{1,128}$/
const SHA256_HEX = /^[0-9a-f]{64}$/
const MINUTE = /^\d{12}$/
const HOUR = /^\d{10}$/
const USERNAME = /^[A-Za-z0-9._-]{3,32}$/
const CLAIMED_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
const MAX_DIGITS_VALUE = 999_999_999_999
const DIGITS_WIDTH = 12

function invalid(path: string): never {
  throw new AppError('VALIDATION_FAILED', [{ path, issue: 'invalid_key_part' }])
}

export function requireUserId(userId: string): string {
  return USER_ID.test(userId) ? userId : invalid('userId')
}

export function requireTokenHash(tokenHash: string): string {
  return SHA256_HEX.test(tokenHash) ? tokenHash : invalid('tokenHash')
}

export function requirePrincipalId(principalId: string): string {
  return USER_ID.test(principalId) ? principalId : invalid('principalId')
}

export function requireMinute(minute: string): string {
  return MINUTE.test(minute) ? minute : invalid('minute')
}

export function requireHour(hour: string): string {
  return HOUR.test(hour) ? hour : invalid('hour')
}

export function requireUsername(username: string): string {
  return USERNAME.test(username) ? username : invalid('username')
}

export function requireClaimedAt(claimedAt: string): string {
  return CLAIMED_AT.test(claimedAt) ? claimedAt : invalid('claimedAt')
}

export function requireAuditAt(at: string): string {
  return CLAIMED_AT.test(at) ? at : invalid('at')
}

export function requireRemoteCalendarId(remoteCalendarId: string): string {
  return remoteCalendarId === '' ? invalid('remoteCalendarId') : remoteCalendarId
}

export function requireDocumentId(docId: string): string {
  return docId === 'cal' || isEntityId('lst', docId) ? docId : invalid('docId')
}

export function requireEntityId(entityId: string): string {
  return isEntityId('evt', entityId) || isEntityId('itm', entityId) ? entityId : invalid('entityId')
}

export function fitsKeyNumber(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_DIGITS_VALUE
}

export function paddedNumber(value: number, path: string): string {
  return fitsKeyNumber(value) ? String(value).padStart(DIGITS_WIDTH, '0') : invalid(path)
}
