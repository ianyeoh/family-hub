export interface QuerySource {
  file: string
  source: string
}

const EXPORTED_FUNCTION = /export\s+(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)/g

export function findUnscopedQueries(
  sources: readonly QuerySource[],
  allowed: readonly string[],
): string[] {
  const unscoped: string[] = []
  for (const { source } of sources) {
    for (const match of source.matchAll(EXPORTED_FUNCTION)) {
      const name = match[1] ?? ''
      const parameters = match[2] ?? ''
      if (!parameters.includes('householdId') && !allowed.includes(name)) unscoped.push(name)
    }
  }
  return unscoped
}
