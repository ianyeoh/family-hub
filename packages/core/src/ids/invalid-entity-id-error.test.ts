import { expect, it } from 'vitest'
import { InvalidEntityIdError } from './invalid-entity-id-error'

it('names the expected prefix in its message', () => {
  const error = new InvalidEntityIdError('hh', 'nope')

  expect(error).toBeInstanceOf(Error)
  expect(error.message).toBe('Expected an id with prefix hh_')
})
