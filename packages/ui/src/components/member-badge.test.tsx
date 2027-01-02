import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MemberBadge } from './member-badge'

afterEach(cleanup)

describe('member badge', () => {
  it('shows the display name as text and its first letter in the circle', () => {
    render(<MemberBadge displayName="Robin" colour="#227b62" />)

    expect(screen.getByText('Robin')).toBeTruthy()
    expect(screen.getByTestId('member-badge-initial').textContent).toBe('R')
  })

  it('fills the circle with the member colour', () => {
    render(<MemberBadge displayName="Robin" colour="#227b62" />)

    expect(screen.getByTestId('member-badge-initial').style.backgroundColor).toBe(
      'rgb(34, 123, 98)',
    )
  })

  it('writes the initial in white on a dark colour', () => {
    render(<MemberBadge displayName="Robin" colour="#2967bd" />)

    expect(screen.getByTestId('member-badge-initial').style.color).toBe('rgb(255, 255, 255)')
  })

  it('writes the initial in black on a light colour', () => {
    render(<MemberBadge displayName="Ana" colour="#a18a0c" />)

    expect(screen.getByTestId('member-badge-initial').style.color).toBe('rgb(0, 0, 0)')
  })

  it('renders with the neutral tokens when the colour is not a hex', () => {
    render(<MemberBadge displayName="Robin" colour="teal" />)

    const initial = screen.getByTestId('member-badge-initial')
    expect(initial.style.backgroundColor).toBe('var(--neutral-chip)')
    expect(initial.style.color).toBe('var(--neutral-chip-ink)')
  })

  it('shows the first letter of a name that starts with an emoji', () => {
    render(<MemberBadge displayName="🦊 Fox" colour="#2967bd" />)

    expect(screen.getByTestId('member-badge-initial').textContent).toBe('🦊')
  })

  it('draws no shape and no bar for a member', () => {
    const { container } = render(<MemberBadge displayName="Robin" colour="#2967bd" />)

    expect(screen.queryByTestId('member-badge-shape')).toBeNull()
    expect(screen.queryByTestId('member-badge-bar')).toBeNull()
    expect(container.querySelector('[style*="clip-path"]')).toBeNull()
  })

  it('rounds the initial with the pill token', () => {
    render(<MemberBadge displayName="Robin" colour="#2967bd" />)

    expect(screen.getByTestId('member-badge-initial').className).toContain(
      'rounded-(--radius-pill)',
    )
  })
})
