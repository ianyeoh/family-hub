import { memberTextColour, MEMBER_COLOUR_PATTERN } from '@family-hub/core'
import type { CSSProperties, ReactElement } from 'react'

function firstLetter(displayName: string): string {
  return Array.from(displayName.trim())[0] ?? ''
}

function circleStyle(colour: string): CSSProperties {
  const size = { width: 'var(--avatar-m)', height: 'var(--avatar-m)' }
  if (!MEMBER_COLOUR_PATTERN.test(colour)) {
    return { ...size, backgroundColor: 'var(--neutral-chip)', color: 'var(--neutral-chip-ink)' }
  }
  return { ...size, backgroundColor: colour, color: memberTextColour(colour) }
}

function MemberBadge({
  displayName,
  colour,
}: {
  displayName: string
  colour: string
}): ReactElement {
  return (
    <span className="inline-flex items-center gap-2 text-body text-ink">
      <span
        aria-hidden="true"
        data-testid="member-badge-initial"
        className="inline-flex shrink-0 items-center justify-center rounded-(--radius-pill) text-body font-[number:var(--fw-medium)]"
        style={circleStyle(colour)}
      >
        {firstLetter(displayName)}
      </span>
      <span>{displayName}</span>
    </span>
  )
}

export { MemberBadge }
