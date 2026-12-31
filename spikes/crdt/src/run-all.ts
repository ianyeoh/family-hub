import { spawnSync } from 'node:child_process'
import { libraries } from './factory.ts'

const withSessions = process.argv.includes('--sessions')

function run(label: string, args: string[]): { ok: boolean; out: string } {
  console.log(`\n## ${label}`)
  const result = spawnSync('pnpm', ['tsx', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const lines = result.stdout.trim().split('\n')
  console.log(
    lines.filter((line) => line.startsWith('RESULT') || line.startsWith('BATCH')).join('\n'),
  )
  return { ok: result.status === 0, out: result.stdout }
}

const summary: Record<string, Record<string, string>> = {}
const mark = (library: string, check: string, ok: boolean) => {
  summary[library] ??= {}
  summary[library][check] = ok ? 'pass' : 'FAIL'
}

for (const library of libraries) {
  mark(
    library,
    'event sessions 10/10',
    run(`event sessions ${library}`, [
      'src/run-batch.ts',
      '--script',
      'src/run-event-session.ts',
      '--library',
      library,
      '--runs',
      '10',
      '--parallel',
      '5',
      '--seed',
      '2000',
    ]).ok,
  )
  mark(
    library,
    'purge canary 10/10',
    run(`purge ${library}`, ['src/run-purge.ts', '--library', library, '--seed', '5000']).ok,
  )
  const size = run(`size ${library}`, ['src/run-size.ts', '--library', library, '--seed', '7'])
  const parsed = JSON.parse(
    size.out
      .split('\n')
      .find((line) => line.startsWith('RESULT'))!
      .slice(7),
  )
  mark(library, 'size and load', parsed.list.stateBytes < 500_000 && parsed.list.loadMedianMs < 500)
  if (withSessions) {
    mark(
      library,
      'list sessions 10/10',
      run(`list sessions ${library}`, [
        'src/run-batch.ts',
        '--script',
        'src/run-list-session.ts',
        '--library',
        library,
        '--runs',
        '10',
        '--parallel',
        '5',
        '--seed',
        '1000',
      ]).ok,
    )
    mark(
      library,
      'offline sessions 10/10',
      run(`offline sessions ${library}`, [
        'src/run-batch.ts',
        '--script',
        'src/run-offline-session.ts',
        '--library',
        library,
        '--runs',
        '10',
        '--parallel',
        '10',
        '--seed',
        '3000',
      ]).ok,
    )
  }
}

console.log('\n## summary')
console.table(summary)
process.exit(
  Object.values(summary).every((row) => Object.values(row).every((value) => value === 'pass'))
    ? 0
    : 1,
)
