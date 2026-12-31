import { describe, expect, it, vi } from 'vitest'

vi.mock('./auth/token-store', async () => {
  const { createFakeTokenStore } = await import('./testing/fake-token-store')
  return { createTokenStore: createFakeTokenStore }
})

describe('F1 app entry without a root element', () => {
  it('renders nothing when the page has no root element', async () => {
    document.body.innerHTML = ''

    await import('./main')

    expect(document.body.innerHTML).toBe('')
  })
})
