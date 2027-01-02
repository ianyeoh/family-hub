const RANDOM_RANGE = 2 ** 32

export function randomUnit(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / RANDOM_RANGE
}
