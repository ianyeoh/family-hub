import { AppError, isEntityId } from '@family-hub/core'

const USER_ID = /^[A-Za-z0-9_-]{1,128}$/
const SHA256_HEX = /^[0-9a-f]{64}$/
const MINUTE = /^\d{12}$/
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

export function requireDocumentId(docId: string): string {
  return docId === 'cal' || isEntityId('lst', docId) ? docId : invalid('docId')
}

export function fitsKeyNumber(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_DIGITS_VALUE
}

export function paddedNumber(value: number, path: string): string {
  return fitsKeyNumber(value) ? String(value).padStart(DIGITS_WIDTH, '0') : invalid(path)
}
