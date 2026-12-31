import { describe, expect, it } from 'vitest'
import { AppError } from './app-error'

describe('AppError', () => {
  it('carries the code and details', () => {
    const error = new AppError('HOUSEHOLD_EXISTS', { path: 'userId' })

    expect(error).toBeInstanceOf(Error)
    expect(error.code).toBe('HOUSEHOLD_EXISTS')
    expect(error.details).toEqual({ path: 'userId' })
  })

  it('has no details when none are given', () => {
    expect(new AppError('INTERNAL').details).toBeUndefined()
  })
})
