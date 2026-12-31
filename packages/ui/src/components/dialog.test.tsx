import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './dialog'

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
