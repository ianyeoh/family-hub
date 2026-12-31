import { spawn } from 'node:child_process'
import { parseArgs } from './rng.ts'

const args = parseArgs(process.argv.slice(2))
const script = args.script
const library = args.library
const runs = Number(args.runs ?? 10)
const parallel = Number(args.parallel ?? runs)
const baseSeed = Number(args.seed ?? 1)

function runOne(index: number): Promise<{ index: number; code: number; lines: string[] }> {
  return new Promise((resolve) => {
    const child = spawn(
      'pnpm',
      ['tsx', script, '--library', library, '--seed', String(baseSeed + index)],
      {
        stdio: ['ignore', 'pipe', 'inherit'],
      },
    )
    let out = ''
    child.stdout.on('data', (chunk) => (out += chunk))
    child.on('close', (code) => resolve({ index, code: code ?? 1, lines: out.trim().split('\n') }))
  })
}

const queue = Array.from({ length: runs }, (_, index) => index)
const results: Awaited<ReturnType<typeof runOne>>[] = []
await Promise.all(
  Array.from({ length: parallel }, async () => {
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      const result = await runOne(next)
      results.push(result)
      console.log(`run ${result.index + 1}/${runs} exit ${result.code}`)
      console.log(result.lines.join('\n'))
    }
  }),
)
const passed = results.filter((result) => result.code === 0).length
console.log(`BATCH ${script} ${library}: ${passed} of ${runs} passed`)
process.exit(passed === runs ? 0 : 1)
