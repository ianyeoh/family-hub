const FNV_OFFSET = 2166136261
const FNV_PRIME = 16777619

export function numericClientId(clientId: string): number {
  let hash = FNV_OFFSET
  for (const char of clientId) {
    hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), FNV_PRIME)
  }
  return hash >>> 0
}
