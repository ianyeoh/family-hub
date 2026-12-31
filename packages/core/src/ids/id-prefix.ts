export const ID_PREFIXES = [
  'hh',
  'mem',
  'evt',
  'lst',
  'itm',
  'rr',
  'con',
  'dev',
  'inv',
  'cli',
] as const

export type IdPrefix = (typeof ID_PREFIXES)[number]
