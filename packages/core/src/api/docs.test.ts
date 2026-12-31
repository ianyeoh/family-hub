import { describe, expect, it } from 'vitest'
import { t } from '../messages/translate'
import { AppendUpdateRequestSchema, AppendUpdateResponseSchema } from './docs'

describe('document append schemas', () => {
  it('accepts a base64 update up to 350,000 characters', () => {
    expect(AppendUpdateRequestSchema.safeParse({ update: 'AQID' }).success).toBe(true)
    expect(AppendUpdateRequestSchema.safeParse({ update: 'A'.repeat(350_000) }).success).toBe(true)
  })

  it('refuses an update over 350,000 characters or a missing update', () => {
    expect(AppendUpdateRequestSchema.safeParse({ update: 'A'.repeat(350_001) }).success).toBe(false)
    expect(AppendUpdateRequestSchema.safeParse({}).success).toBe(false)
  })

  it('refuses an update that is not base64', () => {
    expect(AppendUpdateRequestSchema.safeParse({ update: 'not base64!' }).success).toBe(false)
  })

  it('parses the response with a positive seq and a count or null', () => {
    expect(AppendUpdateResponseSchema.parse({ seq: 3, openItemCount: 2 })).toEqual({
      seq: 3,
      openItemCount: 2,
    })
    expect(AppendUpdateResponseSchema.parse({ seq: 1, openItemCount: null }).openItemCount).toBe(
      null,
    )
  })

  it('refuses a zero or fractional seq and a fractional count', () => {
    expect(AppendUpdateResponseSchema.safeParse({ seq: 0, openItemCount: null }).success).toBe(
      false,
    )
    expect(AppendUpdateResponseSchema.safeParse({ seq: 1.5, openItemCount: null }).success).toBe(
      false,
    )
    expect(AppendUpdateResponseSchema.safeParse({ seq: 1, openItemCount: 1.5 }).success).toBe(false)
  })

  it('words the two document errors', () => {
    expect(t('errors.DOCUMENT_UPDATE_REJECTED')).toBe(
      'That change is not allowed. Your copy was reset to the latest version.',
    )
    expect(t('errors.DOCUMENT_TOO_LARGE')).toBe('That change is too large to save.')
  })
})
