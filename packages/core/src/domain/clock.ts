export type IsoInstant = string

export interface Clock {
  now(): IsoInstant
}
