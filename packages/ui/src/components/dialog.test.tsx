import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog'

function Harness(): ReactElement {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>Open</DialogTrigger>
      <DialogContent closeLabel="Dismiss">
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Body</DialogDescription>
        <button type="button">Inside</button>
      </DialogContent>
    </Dialog>
  )
}

afterEach(cleanup)

describe('FH-15 dialog', () => {
  it('names the close button from the closeLabel prop', () => {
    render(
      <Dialog open>
        <DialogContent closeLabel="Dismiss">
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
        </DialogContent>
      </Dialog>,
    )

    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeTruthy()
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    render(<Harness />)
    const trigger = screen.getByRole('button', { name: 'Open' })

    act(() => {
      trigger.focus()
    })
    fireEvent.click(trigger)
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })

    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger)
    })
  })

  it('pulls focus back into the dialog when it moves outside', () => {
    render(<Harness />)
    const trigger = screen.getByRole('button', { name: 'Open' })

    fireEvent.click(trigger)
    act(() => {
      trigger.focus()
    })

    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)
  })
})

describe('FH-15 dialog layout parts', () => {
  it('renders the header and footer with their slots and merged classes', () => {
    render(
      <Dialog open>
        <DialogContent closeLabel="Dismiss">
          <DialogHeader className="header-extra">
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Body</DialogDescription>
          </DialogHeader>
          <DialogFooter className="footer-extra">
            <button type="button">Confirm</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    )

    const header = screen.getByText('Title').parentElement
    const footer = screen.getByRole('button', { name: 'Confirm' }).parentElement

    expect(header?.getAttribute('data-slot')).toBe('dialog-header')
    expect(header?.className).toContain('header-extra')
    expect(footer?.getAttribute('data-slot')).toBe('dialog-footer')
    expect(footer?.className).toContain('footer-extra')
  })
  it('lays out the footer like a form footer with the primary action last on the right', () => {
    render(
      <Dialog open>
        <DialogContent closeLabel="Dismiss">
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          <DialogFooter>
            <button type="button">Cancel</button>
            <button type="submit">Save</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    )

    const classes = (
      screen.getByRole('button', { name: 'Save' }).parentElement?.className ?? ''
    ).split(/\s+/)

    expect(classes).toContain('sm:flex-row')
    expect(classes).toContain('sm:justify-end')
    expect(classes).toContain('flex-col-reverse')
  })
})

describe('FH-139 dialog motion', () => {
  it('animates the content and the scrim in and out and drops both under reduced motion', () => {
    render(
      <Dialog open>
        <DialogContent closeLabel="Dismiss">
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
        </DialogContent>
      </Dialog>,
    )

    const content = screen.getByRole('dialog')
    const scrim = document.querySelector('[data-slot="dialog-overlay"]')

    for (const element of [content, scrim]) {
      expect(element?.className).toContain('motion-reduce:animate-none')
    }
    expect(content.className).toContain('data-[state=open]:animate-dialog-in')
    expect(content.className).toContain('data-[state=closed]:animate-dialog-out')
    expect(scrim?.className).toContain('data-[state=open]:animate-scrim-in')
    expect(scrim?.className).toContain('data-[state=closed]:animate-scrim-out')
  })
})
