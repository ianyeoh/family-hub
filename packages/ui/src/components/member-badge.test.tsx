import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MEMBER_COLOURS } from '../theme/member-colours'
import { MemberBadge } from './member-badge'

afterEach(cleanup)

function colourOf(name: string): string {
  return MEMBER_COLOURS.find((entry) => entry.name === name)?.hex ?? ''
}

function shapeOf(name: string): string {
  return MEMBER_COLOURS.find((entry) => entry.name === name)?.shape ?? ''
}

function parsedClipPath(shape: string): string {
  const probe = document.createElement('span')
  probe.style.clipPath = shape
  return probe.style.clipPath
}

describe('FH-21 member badge', () => {
  it('shows the display name as text and its first letter in the circle', () => {
    render(<MemberBadge displayName="Robin" colour={colourOf('teal')} />)

    expect(screen.getByText('Robin')).toBeTruthy()
    expect(screen.getByTestId('member-badge-initial').textContent).toBe('R')
  })

  it('colours the circle, letter and bar from the member tokens', () => {
    render(<MemberBadge displayName="Robin" colour={colourOf('teal')} />)

    const initial = screen.getByTestId('member-badge-initial')
    const bar = screen.getByTestId('member-badge-bar')
    expect(initial.style.backgroundColor).toBe('var(--member-teal-soft)')
    expect(initial.style.color).toBe('var(--member-teal-ink)')
    expect(bar.style.backgroundColor).toBe('var(--member-teal)')
  })

  it('renders with the neutral tokens when the colour is unknown', () => {
    render(<MemberBadge displayName="Robin" colour="#123456" />)

    const initial = screen.getByTestId('member-badge-initial')
    expect(initial.style.backgroundColor).toBe('var(--neutral-chip)')
    expect(initial.style.color).toBe('var(--neutral-chip-ink)')
  })

  it('shows the first letter of a name that starts with an emoji', () => {
    render(<MemberBadge displayName="🦊 Fox" colour="#123456" />)

    expect(screen.getByTestId('member-badge-initial').textContent).toBe('🦊')
  })

  it('draws a shape badge in the member colour', () => {
    render(<MemberBadge displayName="Robin" colour={colourOf('teal')} />)

    const shape = screen.getByTestId('member-badge-shape')
    expect(shape.getAttribute('aria-hidden')).toBe('true')
    expect(shape.style.backgroundColor).toBe('var(--member-teal)')
    expect(shape.style.clipPath).toBe(parsedClipPath(shapeOf('teal')))
  })

  it('gives two members with the same initial different shapes', () => {
    render(
      <>
        <MemberBadge displayName="Poppy" colour={colourOf('poppy')} />
        <MemberBadge displayName="Plum" colour={colourOf('plum')} />
      </>,
    )

    const [poppy, plum] = screen.getAllByTestId('member-badge-shape')
    expect(poppy?.style.clipPath).not.toBe('')
    expect(poppy?.style.clipPath).not.toBe(plum?.style.clipPath)
  })

  it('draws no shape badge when the colour is unknown', () => {
    render(<MemberBadge displayName="Robin" colour="#123456" />)

    expect(screen.queryByTestId('member-badge-shape')).toBeNull()
  })
})
