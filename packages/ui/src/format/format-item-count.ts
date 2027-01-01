const COUNT_FORMAT = new Intl.NumberFormat('en-AU')

export function formatItemCount(count: number): string {
  if (!Number.isInteger(count) || count < 1) return ''
  return `${COUNT_FORMAT.format(count)} ${count === 1 ? 'item' : 'items'}`
}
