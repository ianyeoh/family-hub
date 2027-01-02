import { describe, expect, it } from 'vitest'
import { numericClientId } from './client-id'

describe('numericClientId across a household', () => {
  it('gives 2,000 distinct ids distinct numbers', () => {
    const numbers = new Set<number>()
    for (let index = 0; index < 2000; index += 1) {
      numbers.add(numericClientId(`cli_01HZX3K9M2Q7R8S5T6V0W${String(index).padStart(5, '0')}`))
    }

    expect(numbers.size).toBe(2000)
  })
})
