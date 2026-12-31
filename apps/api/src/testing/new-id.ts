import { createIdGenerator, type IdPrefix } from '@family-hub/core'

const generator = createIdGenerator({ now: () => new Date().toISOString() }, Math.random)

export function newId(prefix: IdPrefix): string {
  return generator.newId(prefix)
}
