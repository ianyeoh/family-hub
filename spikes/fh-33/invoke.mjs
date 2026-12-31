import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'

export const FN = 'family-hub-dev-spike33b-log'
export const aws = (...args) => execFileSync('aws', args, { encoding: 'utf8', maxBuffer: 1 << 26 })

export function makeInvoker(outDir, rawFile) {
  return (payload, tag) => {
    writeFileSync(`${outDir}/payload.json`, JSON.stringify(payload))
    const meta = JSON.parse(aws('lambda', 'invoke', '--function-name', FN, '--cli-binary-format', 'raw-in-base64-out', '--payload', `file://${outDir}/payload.json`, '--log-type', 'Tail', `${outDir}/response.json`, '--output', 'json'))
    const report = Buffer.from(meta.LogResult, 'base64').toString().split('\n').find((l) => l.startsWith('REPORT')) ?? ''
    const num = (name) => Number((report.match(new RegExp(`${name}: ([0-9.]+)`)) ?? [])[1] ?? NaN)
    const body = JSON.parse(readFileSync(`${outDir}/response.json`, 'utf8'))
    const entry = { tag, mode: payload.mode, body, duration: num('Duration'), init: num('Init Duration'), maxMem: num('Max Memory Used'), report, functionError: meta.FunctionError ?? null }
    if (rawFile) appendFileSync(rawFile, JSON.stringify(entry) + '\n')
    return entry
  }
}
