import { describe, expect, it } from 'vitest'
import { galleryCopy } from './gallery-copy'

const RELATIVE = /^Last updated (just now|yesterday|\d+ (minute|hour|day)s? ago)$/

describe('galleryCopy', () => {
  it.each([galleryCopy.staleNoticeLabel, galleryCopy.staleWarningLabel])(
    'writes the freshness stamp as a relative time: %s',
    (label) => {
      expect(label).toMatch(RELATIVE)
    },
  )

  it('reads the notice stamp as 2 minutes ago and the warning as 29 minutes ago', () => {
    expect([galleryCopy.staleNoticeLabel, galleryCopy.staleWarningLabel]).toEqual([
      'Last updated 2 minutes ago',
      'Last updated 29 minutes ago',
    ])
  })
})
