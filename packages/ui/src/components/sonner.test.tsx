import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { toast } from 'sonner'
import { Toaster } from './sonner'

afterEach(cleanup)

describe('FH-15 toaster', () => {
  it('sizes toast text from the type scale and layers it on the toast token', async () => {
    const { container } = render(<Toaster theme="light" />)

    act(() => {
      toast('Saved', { description: 'Shopping list' })
    })
    const title = await screen.findByText('Saved')
    const description = await screen.findByText('Shopping list')
    const toaster = container.ownerDocument.querySelector<HTMLElement>('[data-sonner-toaster]')

    expect(title.className).toContain('text-body!')
    expect(description.className).toContain('text-body!')
    expect(toaster?.style.zIndex).toBe('var(--z-toast)')
    expect(toaster?.style.fontFamily).toBe('var(--font-sans)')
  })
})
