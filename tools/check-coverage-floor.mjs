import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const MINIMUM_FLOOR = { core: 90, default: 80 }
const METRICS = ['lines', 'branches']

function isLowered(group, baseValue, currentValue) {
  if (typeof currentValue !== 'number') return true
  if (currentValue < MINIMUM_FLOOR[group]) return true
  return typeof baseValue === 'number' && currentValue < baseValue
}

export function findLoweredFloors(base, current) {
  return Object.keys(MINIMUM_FLOOR).flatMap((group) =>
    METRICS.filter((metric) =>
      isLowered(group, base?.[group]?.[metric], current?.[group]?.[metric]),
    ).map((metric) => `${group}.${metric}`),
  )
}

function readBaseFloor() {
  try {
    const raw = execFileSync('git', ['show', 'origin/main:coverage-floor.json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

function main() {
  const current = JSON.parse(readFileSync('coverage-floor.json', 'utf8'))
  const base = readBaseFloor()
  if (!base) console.log('origin/main has no coverage-floor.json: skipping the comparison')
  const lowered = findLoweredFloors(base, current)
  for (const key of lowered) console.log(`lowered: ${key}`)
  if (lowered.length > 0) process.exit(1)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
