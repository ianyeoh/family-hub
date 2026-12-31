import type { CSSProperties, ReactElement } from 'react'
import { findMemberColour } from '../theme/member-colours'

type BadgeTokens = { base: string; soft: string; ink: string; shape: string | null }

const NEUTRAL_TOKENS: BadgeTokens = {
  base: 'var(--neutral-chip-ink)',
  soft: 'var(--neutral-chip)',
  ink: 'var(--neutral-chip-ink)',
  shape: null,
}

function tokensFor(colour: string): BadgeTokens {
  const member = findMemberColour(colour)
  if (member === null) return NEUTRAL_TOKENS
  const { name, shape } = member
  return {
    base: `var(--member-${name})`,
    soft: `var(--member-${name}-soft)`,
    ink: `var(--member-${name}-ink)`,
    shape,
  }
}

function firstLetter(displayName: string): string {
  return Array.from(displayName.trim())[0] ?? ''
}

function shape(base: string): CSSProperties {
  return { width: 'var(--dot)', height: 'var(--dot)', backgroundColor: base }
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
        className="rounded-full"
        style={bar}
      />
      <span className="relative inline-flex shrink-0">
        <span
          aria-hidden="true"
          data-testid="member-badge-initial"
          className="inline-flex items-center justify-center rounded-full text-body font-[number:var(--fw-medium)]"
          style={circle}
        >
          {firstLetter(displayName)}
        </span>
        {tokens.shape === null ? null : (
          <span
            aria-hidden="true"
            data-testid="member-badge-shape"
            className="absolute right-0 bottom-0"
            style={{ ...shape(tokens.base), clipPath: tokens.shape }}
          />
        )}
      </span>
      <span className="self-center">{displayName}</span>
    </span>
  )
}

export { MemberBadge }
