import { isEntityId } from '@family-hub/core'
import { afterEach, describe, expect, it } from 'vitest'
import { readClientId } from './client-id'

describe('FH-41 client id', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('creates a cli id on first run', () => {
    expect(isEntityId('cli', readClientId(window.localStorage))).toBe(true)
  })

  it('keeps the same id on the next run', () => {
    const first = readClientId(window.localStorage)

    expect(readClientId(window.localStorage)).toBe(first)
  })
})
