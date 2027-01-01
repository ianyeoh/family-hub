const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS
const PREFIX = 'Last updated'

function plural(count: number, unit: string): string {
  return `${String(count)} ${unit}${count === 1 ? '' : 's'} ago`
}

function relativeTime(elapsedMs: number): string {
  if (elapsedMs < MINUTE_MS) return 'just now'
  if (elapsedMs < HOUR_MS) return plural(Math.floor(elapsedMs / MINUTE_MS), 'minute')
  if (elapsedMs < DAY_MS) return plural(Math.floor(elapsedMs / HOUR_MS), 'hour')
  if (elapsedMs < 2 * DAY_MS) return 'yesterday'
  return plural(Math.floor(elapsedMs / DAY_MS), 'day')
}

export function formatLastUpdated(updatedAt: Date, now: Date): string {
  const elapsedMs = now.getTime() - updatedAt.getTime()
  if (Number.isNaN(elapsedMs)) return ''
  return `${PREFIX} ${relativeTime(elapsedMs)}`
}
