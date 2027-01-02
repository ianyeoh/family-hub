import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MEMBER_COLOURS } from '../theme/member-colours'
import { MemberBadge } from './member-badge'

afterEach(cleanup)

function colourOf(name: string): string {
  return MEMBER_COLOURS.find((entry) => entry.name === name)?.hex ?? ''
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

  it('draws no shape for a member', () => {
    const { container } = render(<MemberBadge displayName="Robin" colour={colourOf('teal')} />)

    expect(screen.queryByTestId('member-badge-shape')).toBeNull()
    expect(container.querySelector('[style*="clip-path"]')).toBeNull()
  })

  it('tells two members with the same initial apart by colour and name', () => {
    render(
      <>
        <MemberBadge displayName="Pat" colour={colourOf('orange')} />
        <MemberBadge displayName="Paz" colour={colourOf('purple')} />
      </>,
    )

    const [orange, purple] = screen.getAllByTestId('member-badge-initial')
    expect(orange?.textContent).toBe(purple?.textContent)
    expect(orange?.style.color).not.toBe(purple?.style.color)
  })

  it('rounds the initial and the bar with the pill token', () => {
    render(<MemberBadge displayName="Robin" colour={colourOf('teal')} />)

    expect(screen.getByTestId('member-badge-initial').className).toContain(
      'rounded-(--radius-pill)',
    )
    expect(screen.getByTestId('member-badge-bar').className).toContain('rounded-(--radius-pill)')
  })
})
