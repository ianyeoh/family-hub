import { describe, expect, it } from 'vitest'
import { t, type MessageKey } from './translate'

describe('FH-130 message catalogue', () => {
  it('returns the app name when the key is app.name', () => {
    expect(t('app.name')).toBe('Family Hub')
  })

  it('throws unknown message key when the path does not exist', () => {
    expect(() => t('app.missing' as MessageKey)).toThrow('Unknown message key: app.missing')
  })

  it('throws unknown message key when the path ends in an object', () => {
    expect(() => t('app' as MessageKey)).toThrow('Unknown message key: app')
  })
})
