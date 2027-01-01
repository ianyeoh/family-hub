import type { CSSProperties, ReactElement } from 'react'
import { findMemberColour } from '../theme/member-colours'

type BadgeTokens = { base: string; soft: string; ink: string }

const NEUTRAL_TOKENS: BadgeTokens = {
  base: 'var(--neutral-chip-ink)',
  soft: 'var(--neutral-chip)',
  ink: 'var(--neutral-chip-ink)',
}

function tokensFor(colour: string): BadgeTokens {
  const member = findMemberColour(colour)
  if (member === null) return NEUTRAL_TOKENS
  const { name } = member
  return {
    base: `var(--member-${name})`,
    soft: `var(--member-${name}-soft)`,
    ink: `var(--member-${name}-ink)`,
  }
}

function firstLetter(displayName: string): string {
  return Array.from(displayName.trim())[0] ?? ''
}

function MemberBadge({
  displayName,
  colour,
}: {
  displayName: string
  colour: string
}): ReactElement {
  const tokens = tokensFor(colour)
  const circle: CSSProperties = {
    width: 'var(--avatar-m)',
    height: 'var(--avatar-m)',
    backgroundColor: tokens.soft,
    color: tokens.ink,
  }
  const bar: CSSProperties = { width: 'var(--border-w-accent)', backgroundColor: tokens.base }

  return (
    <span className="inline-flex items-stretch gap-2 text-body text-ink">
      <span
        aria-hidden="true"
        data-testid="member-badge-bar"
        className="rounded-(--radius-pill)"
        style={bar}
      />
      <span
        aria-hidden="true"
        data-testid="member-badge-initial"
        className="inline-flex shrink-0 items-center justify-center rounded-(--radius-pill) text-body font-[number:var(--fw-medium)]"
        style={circle}
      >
        {firstLetter(displayName)}
      </span>
      <span className="self-center">{displayName}</span>
    </span>
  )
}

export { MemberBadge }
