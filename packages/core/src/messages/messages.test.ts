import { describe, expect, it } from 'vitest'
import { ERROR_CODES } from '../errors/error-code'
import { messages } from './en'

describe('error messages', () => {
  it('has a message for every error code', () => {
    expect(Object.keys(messages.errors).sort()).toEqual([...ERROR_CODES].sort())
    for (const code of ERROR_CODES) expect(messages.errors[code].length).toBeGreaterThan(0)
  })
})
