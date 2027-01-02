import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemberColourPicker } from './member-colour-picker'

afterEach(cleanup)

function Harness({ onChange }: { onChange: (colour: string) => void }): ReactElement {
  const [value, setValue] = useState('#2967bd')
  return (
    <MemberColourPicker
      value={value}
      onChange={(colour) => {
        setValue(colour)
        onChange(colour)
      }}
    />
  )
}

function area(): HTMLElement {
  return screen.getByRole('slider', { name: 'Saturation and brightness' })
}

function hex(): HTMLInputElement {
  const field = screen.getByLabelText('Hex')
  if (!(field instanceof HTMLInputElement)) throw new Error('not an input')
  return field
}

function typeHex(text: string): void {
  fireEvent.change(hex(), { target: { value: text } })
  fireEvent.blur(hex())
}

describe('MemberColourPicker', () => {
  it('shows the value in the Hex field and names saturation and brightness', () => {
    render(<Harness onChange={vi.fn()} />)

    expect(hex().value).toBe('#2967bd')
    expect(area().getAttribute('aria-valuetext')).toMatch(
      /^Saturation \d+ percent, brightness \d+ percent$/,
    )
    expect(area().tabIndex).toBe(0)
  })

  it('moves the area thumb 1 percent with an arrow key', () => {
    render(<Harness onChange={vi.fn()} />)
    const before = Number(area().getAttribute('aria-valuenow'))

    fireEvent.keyDown(area(), { key: 'ArrowRight' })

    expect(Number(area().getAttribute('aria-valuenow'))).toBe(before + 1)
  })

  it('moves the area thumb 10 percent with Shift and an arrow key', () => {
    render(<Harness onChange={vi.fn()} />)
    const before = Number(area().getAttribute('aria-valuenow'))

    fireEvent.keyDown(area(), { key: 'ArrowLeft', shiftKey: true })

    expect(Number(area().getAttribute('aria-valuenow'))).toBe(before - 10)
  })

  it('changes brightness with the vertical arrows', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    fireEvent.keyDown(area(), { key: 'ArrowUp' })

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(area().getAttribute('aria-valuetext')).toContain('brightness 75 percent')
  })

  it('labels the hue range input Hue', () => {
    render(<Harness onChange={vi.fn()} />)

    const hue = screen.getByLabelText('Hue')

    expect(hue.getAttribute('type')).toBe('range')
  })

  it('applies a typed hex on blur and stores it lower-case', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    typeHex('#3A6FAE')

    expect(onChange).toHaveBeenLastCalledWith('#3a6fae')
    expect(hex().value).toBe('#3a6fae')
  })

  it('applies a typed hex on Enter', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    fireEvent.change(hex(), { target: { value: '#3a6fae' } })
    fireEvent.keyDown(hex(), { key: 'Enter' })

    expect(onChange).toHaveBeenLastCalledWith('#3a6fae')
  })

  it('rejects an invalid hex and keeps the last valid colour', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    typeHex('#12')

    expect(screen.getByText('Enter a colour like #2967bd.')).toBeTruthy()
    expect(onChange).not.toHaveBeenCalled()
    expect(hex().value).toBe('#2967bd')
  })

  it('adjusts a low contrast colour and says so', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    typeHex('#f2d94e')

    expect(onChange).toHaveBeenLastCalledWith('#a18a0c')
    expect(hex().value).toBe('#a18a0c')
    expect(screen.getByText('Adjusted from #f2d94e for contrast.')).toBeTruthy()
  })

  it('shows no adjusted line for a passing colour', () => {
    render(<Harness onChange={vi.fn()} />)

    typeHex('#3a6fae')

    expect(screen.queryByText(/Adjusted from/)).toBeNull()
  })

  it('drags the thumb with a pointer and blocks page scrolling', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    vi.spyOn(area(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100))

    fireEvent.pointerDown(area(), { clientX: 200, clientY: 0, pointerId: 1, pointerType: 'touch' })
    fireEvent.pointerMove(area(), { clientX: 150, clientY: 25, pointerId: 1, pointerType: 'touch' })

    expect(area().getAttribute('aria-valuetext')).toBe(
      'Saturation 75 percent, brightness 75 percent',
    )
    expect(area().style.touchAction).toBe('none')
  })

  it('ignores pointer moves after the pointer is released', () => {
    render(<Harness onChange={vi.fn()} />)
    vi.spyOn(area(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100))

    fireEvent.pointerDown(area(), { clientX: 200, clientY: 0, pointerId: 1 })
    fireEvent.pointerUp(area(), { pointerId: 1 })
    fireEvent.pointerMove(area(), { clientX: 0, clientY: 100, pointerId: 1 })

    expect(area().getAttribute('aria-valuetext')).toBe(
      'Saturation 100 percent, brightness 100 percent',
    )
  })

  it('previews nothing beside the field', () => {
    render(<Harness onChange={vi.fn()} />)

    expect(screen.queryByTestId('member-colour-preview')).toBeNull()
  })
})
