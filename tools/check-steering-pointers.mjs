import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const STEERING_DIR = 'docs/steering'
const MAX_POINTER_LINES = 40
const MIN_COPIED_LINE_LENGTH = 30

const HARNESSES = [
  { name: 'agents', files: ['AGENTS.md'] },
  { name: 'claude', files: ['CLAUDE.md'] },
  { name: 'gemini', files: ['GEMINI.md'] },
  { name: 'kiro', dir: '.kiro/steering', ext: '.md' },
  { name: 'cursor', dir: '.cursor/rules', ext: '.mdc' },
  {
    name: 'copilot',
    files: ['.github/copilot-instructions.md'],
    dir: '.github/instructions',
    ext: '.instructions.md',
  },
  { name: 'windsurf', dir: '.windsurf/rules', ext: '.md' },
  { name: 'cline', dir: '.clinerules', ext: '.md' },
  { name: 'roo', dir: '.roo/rules', ext: '.md' },
  { name: 'continue', dir: '.continue/rules', ext: '.md' },
  { name: 'aider', files: ['CONVENTIONS.md', '.aider.conf.yml'] },
]

const withoutFrontMatter = (text) => text.replace(/^---\n[\s\S]*?\n---\n/, '')

const contentLines = (text) =>
  withoutFrontMatter(text)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')

const copiableLines = (coreFiles) =>
  new Set(
    [...coreFiles.values()]
      .flatMap(contentLines)
      .filter((line) => line.length >= MIN_COPIED_LINE_LENGTH),
  )

const checkLength = (path, lines, limit) =>
  lines.length > limit ? [`${path}: ${lines.length} content lines, the limit is ${limit}`] : []

const checkCopies = (path, lines, copiable) =>
  lines.filter((line) => copiable.has(line)).map((line) => `${path}: copies rule text "${line}"`)

const checkCoverage = (harness, files, coreFiles) => {
  const all = [...files.values()].join('\n')
  return [...coreFiles.keys()]
    .filter((name) => !all.includes(`${STEERING_DIR}/${name}`))
    .map((name) => `${harness}: no pointer references ${STEERING_DIR}/${name}`)
}

export const checkPointerSet = (harness, files, coreFiles, maxLines) => {
  const copiable = copiableLines(coreFiles)
  const perFile = [...files].flatMap(([path, text]) => {
    const lines = contentLines(text)
    return [...checkLength(path, lines, maxLines), ...checkCopies(path, lines, copiable)]
  })
  return [...checkCoverage(harness, files, coreFiles), ...perFile]
}

const readFiles = (root, paths) =>
  new Map(paths.map((path) => [path, readFileSync(join(root, path), 'utf8')]))

const listDir = (root, dir, ext) =>
  existsSync(join(root, dir))
    ? readdirSync(join(root, dir))
        .filter((name) => name.endsWith(ext))
        .map((name) => `${dir}/${name}`)
    : []

const harnessPaths = (root, { files = [], dir, ext }) => [
  ...files.filter((path) => existsSync(join(root, path))),
  ...(dir ? listDir(root, dir, ext) : []),
]

const coreName = (path) => path.slice(STEERING_DIR.length + 1)

const readCoreFiles = (root) => {
  const paths = listDir(root, STEERING_DIR, '.md').filter((path) => !path.endsWith('/README.md'))
  return new Map([...readFiles(root, paths)].map(([path, text]) => [coreName(path), text]))
}

export const checkRepository = (root) => {
  const coreFiles = readCoreFiles(root)
  return HARNESSES.flatMap((harness) =>
    checkPointerSet(
      harness.name,
      readFiles(root, harnessPaths(root, harness)),
      coreFiles,
      MAX_POINTER_LINES,
    ),
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const violations = checkRepository(process.cwd())
  violations.forEach((violation) => console.error(violation))
  process.exit(violations.length === 0 ? 0 : 1)
}
