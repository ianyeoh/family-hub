import { describe, expect, it } from 'vitest'
import { DOCUMENT_RULES } from './document-rules'

describe('DOCUMENT_RULES', () => {
  it('is a list of rule functions', () => {
    expect(DOCUMENT_RULES.length).toBeGreaterThan(0)
    expect(DOCUMENT_RULES.every((rule) => typeof rule === 'function')).toBe(true)
  })
})
