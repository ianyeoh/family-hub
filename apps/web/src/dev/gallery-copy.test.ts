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
})
