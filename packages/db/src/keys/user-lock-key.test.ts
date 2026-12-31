import { describe, expect, it } from 'vitest'
import { userLockKey } from './user-lock-key'

describe('userLockKey', () => {
  it('builds the login partition and HOUSEHOLD sort key', () => {
    expect(userLockKey('user-1')).toEqual({ pk: 'USER#user-1', sk: 'HOUSEHOLD' })
  })

  it('throws for an empty login id', () => {
    expect(() => userLockKey('')).toThrow(Error)
  })
})
