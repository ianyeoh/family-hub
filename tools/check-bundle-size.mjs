import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

const DIST_DIR = 'apps/web/dist'
const BUDGETS_FILE = new URL('./performance-budgets.json', import.meta.url)
const SCRIPT_SRC = /<script\b[^>]*?\bsrc="([^"]+)"/g
const MODULEPRELOAD_HREF = /<link\b(?=[^>]*\brel="modulepreload")[^>]*?\bhref="([^"]+)"/g

function matchAll(pattern, text) {
  return [...text.matchAll(pattern)].map((match) => match[1])
}

export function collectInitialScriptPaths(distDir) {
  const html = readFileSync(join(distDir, 'index.html'), 'utf8')
  const references = [...matchAll(SCRIPT_SRC, html), ...matchAll(MODULEPRELOAD_HREF, html)]
  const local = references.filter((reference) => reference.startsWith('/'))
  return [...new Set(local)].map((reference) => join(distDir, reference.slice(1)))
}

export function sumGzipBytes(files) {
  return files.reduce((total, file) => total + gzipSync(readFileSync(file), { level: 9 }).length, 0)
}

export function isWithinBudget(bytes, limit) {
  return bytes <= limit
}

function main() {
  const { initialJsGzipBytes } = JSON.parse(readFileSync(BUDGETS_FILE, 'utf8'))
  const scripts = collectInitialScriptPaths(DIST_DIR)
  if (scripts.length === 0) {
    console.error(`no local scripts found in ${join(DIST_DIR, 'index.html')}`)
    process.exit(1)
  }
  const bytes = sumGzipBytes(scripts)
  console.log(`initial JS gzip: ${bytes} bytes (limit ${initialJsGzipBytes})`)
  if (!isWithinBudget(bytes, initialJsGzipBytes)) process.exit(1)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
