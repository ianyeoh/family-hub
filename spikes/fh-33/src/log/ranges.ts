export interface IdRange {
  client: number
  start: number
  names: string[]
  eventId: string
  owner: string
}

export type RangeLookup = (client: number, clock: number) => Promise<IdRange | undefined>

export function fieldAt(range: IdRange, clock: number): string | undefined {
  return range.names[clock - range.start]
}

export function covers(range: IdRange, clock: number): boolean {
  return clock >= range.start && clock < range.start + range.names.length
}
