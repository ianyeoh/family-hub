import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { toast } from 'sonner'
import { ThemeProvider } from '../theme/theme-provider'
import { Toaster } from './sonner'

afterEach(cleanup)

describe('FH-15 toaster', () => {
  it('sizes toast text from the type scale and layers it on the toast token', async () => {
    const { container } = render(
      <ThemeProvider>
        <Toaster />
      </ThemeProvider>,
    )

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

  it('follows the stored theme preference', async () => {
    localStorage.setItem('fh.theme', 'dark')
    render(
      <ThemeProvider>
        <Toaster />
      </ThemeProvider>,
    )

    act(() => {
      toast('Saved')
    })
    await screen.findByText('Saved')

    const toaster = document.querySelector('[data-sonner-toaster]')
    expect(toaster?.getAttribute('data-sonner-theme')).toBe('dark')
    localStorage.clear()
  })

  it('shows a toast outside a theme provider', async () => {
    render(<Toaster />)

    act(() => {
      toast('Saved outside')
    })
    expect(await screen.findByText('Saved outside')).toBeTruthy()
  })

  it('draws the toast as an inverted chip with the dialog shadow', async () => {
    render(<Toaster />)

    act(() => {
      toast('Saved chip')
    })
    await screen.findByText('Saved chip')
    const toaster = document.querySelector<HTMLElement>('[data-sonner-toaster]')
    const chip = document.querySelector('[data-sonner-toast]')

    expect(toaster?.style.getPropertyValue('--normal-bg')).toBe('var(--ink)')
    expect(toaster?.style.getPropertyValue('--normal-text')).toBe('var(--bg)')
    expect(toaster?.style.getPropertyValue('--normal-border')).toBe('var(--ink)')
    expect(toaster?.style.getPropertyValue('--border-radius')).toBe('var(--radius-s)')
    expect(chip?.className).toContain('shadow-(--shadow-1)')
  })

  it('styles the action as an underlined quiet button on the chip', async () => {
    render(<Toaster />)

    act(() => {
      toast('Item removed', { action: { label: 'Undo', onClick: () => undefined } })
    })
    const action = await screen.findByRole('button', { name: 'Undo' })

    expect(action.className).toContain('bg-transparent!')
    expect(action.className).toContain('text-(--bg)!')
    expect(action.className).toContain('underline')
  })
})
