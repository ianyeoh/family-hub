import type { Clock } from '../domain/clock'
import { CROCKFORD_ALPHABET } from './crockford'
import type { IdPrefix } from './id-prefix'

export type RandomSource = () => number

export interface IdGenerator {
  newId(prefix: IdPrefix): string
}

const TIME_CHARS = 10
const RANDOM_CHARS = 16
const BASE = CROCKFORD_ALPHABET.length

function encodeTime(milliseconds: number): string {
  let rest = milliseconds
  let encoded = ''
  for (let index = 0; index < TIME_CHARS; index += 1) {
    encoded = `${CROCKFORD_ALPHABET.charAt(rest % BASE)}${encoded}`
    rest = Math.floor(rest / BASE)
  }
  return encoded
}

function encodeRandom(random: RandomSource): string {
  let encoded = ''
  for (let index = 0; index < RANDOM_CHARS; index += 1) {
    encoded += CROCKFORD_ALPHABET.charAt(Math.floor(random() * BASE) % BASE)
  }
  return encoded
}

export function createIdGenerator(clock: Clock, random: RandomSource): IdGenerator {
  return {
    newId: (prefix) => `${prefix}_${encodeTime(Date.parse(clock.now()))}${encodeRandom(random)}`,
  }
}
