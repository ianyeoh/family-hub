import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

export function isAccountMatch(actual, expected) {
  return actual === expected
}

function readStageArgument(argv) {
  const index = argv.indexOf('--stage')
  return index === -1 ? 'dev' : (argv[index + 1] ?? 'dev')
}

function readCallerAccount() {
  const output = execFileSync(
    'aws',
    ['sts', 'get-caller-identity', '--query', 'Account', '--output', 'text'],
    {
      encoding: 'utf8',
    },
  )
  return output.trim()
}

async function main() {
  const { getStageConfig } = await import('../infra/config/stages.ts')
  const expected = getStageConfig(readStageArgument(process.argv.slice(2))).account
  const actual = readCallerAccount()
  console.log(`expected=${expected} actual=${actual}`)
  if (!isAccountMatch(actual, expected)) process.exit(1)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
