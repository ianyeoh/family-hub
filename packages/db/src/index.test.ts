import { expect, it } from 'vitest'

it('exposes a loadable entry module', async () => {
  const entry = await import('./index')

  expect(typeof entry).toBe('object')
})
