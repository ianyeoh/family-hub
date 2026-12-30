import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { basename, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findComments } from './find-comments.mjs'

const SKIPPED_FILES = new Set(['pnpm-lock.yaml'])

const SYNTAX_BY_EXTENSION = {
  '.css': 'css',
  '.json': 'json',
  '.jsonc': 'json',
  '.yml': 'hash',
  '.yaml': 'hash',
  '.toml': 'hash',
  '.sh': 'shell',
  '.sql': 'sql',
  '.html': 'html',
}

const SYNTAX_BY_NAME = {
  '.gitignore': 'hash',
  '.gitattributes': 'hash',
  '.prettierignore': 'hash',
  '.env.example': 'hash',
  '.editorconfig': 'ini',
}

const HUSKY_DIRECTORY = '.husky/'

export const syntaxFor = (path) => {
  if (SKIPPED_FILES.has(path)) return undefined
  if (path.startsWith(HUSKY_DIRECTORY) && !path.slice(HUSKY_DIRECTORY.length).includes('/')) {
    return 'shell'
  }
  return SYNTAX_BY_NAME[basename(path)] ?? SYNTAX_BY_EXTENSION[extname(path)]
}

const listFiles = () =>
  execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split('\0')
    .filter((path) => path !== '' && existsSync(path))

const scan = (path, syntax) =>
  findComments(readFileSync(path, 'utf8'), syntax).map(
    ({ line }) => `${path}:${line}: comment found`,
  )

export const checkFiles = (paths) => {
  const scanned = paths.map((path) => [path, syntaxFor(path)]).filter(([, syntax]) => syntax)
  return {
    count: scanned.length,
    violations: scanned.flatMap(([path, syntax]) => scan(path, syntax)),
  }
}

const main = () => {
  const { count, violations } = checkFiles(listFiles())
  if (violations.length === 0) return process.stdout.write(`no comments in ${count} files\n`)
  process.stdout.write(`${violations.join('\n')}\n`)
  process.exitCode = 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
