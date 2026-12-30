import { describe, expect, it } from 'vitest'

describe('F1 app entry without a root element', () => {
  it('renders nothing when the page has no root element', async () => {
    document.body.innerHTML = ''

    await import('./main')

    expect(document.body.innerHTML).toBe('')
  })
})
