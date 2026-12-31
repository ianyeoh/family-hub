import type { IdPrefix } from './id-prefix'

export class InvalidEntityIdError extends Error {
  readonly prefix: IdPrefix
  readonly value: string

  constructor(prefix: IdPrefix, value: string) {
    super(`Expected an id with prefix ${prefix}_`)
    this.name = 'InvalidEntityIdError'
    this.prefix = prefix
    this.value = value
  }
}
