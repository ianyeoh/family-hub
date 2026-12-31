import { describe, expect, it } from 'vitest'
import { t } from './translate'

function translateUnchecked(key: string): unknown {
  return Reflect.apply(t, undefined, [key])
}

describe('FH-130 message catalogue', () => {
  it('returns the app name when the key is app.name', () => {
    expect(t('app.name')).toBe('Family Hub')
  })

  it('throws unknown message key when the path does not exist', () => {
    expect(() => translateUnchecked('app.missing')).toThrow('Unknown message key: app.missing')
  })

  it('throws unknown message key when the path ends in an object', () => {
    expect(() => translateUnchecked('app')).toThrow('Unknown message key: app')
  })

  it('throws unknown message key when the path continues past a message', () => {
    expect(() => translateUnchecked('app.name.extra')).toThrow(
      'Unknown message key: app.name.extra',
    )
  })
})
