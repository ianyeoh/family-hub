import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'

const UI_SOURCE = /^(apps\/web\/src|packages\/ui\/src)\//
const NON_PRODUCTION = /\.(test|spec|fixture)\./
const GIT_DIFF_FAILURE = 'git diff failed'
const DRAFT_FOLDER = 'docs/ui-drafts/'
const OPT_OUT_LABEL = 'no-ui-change'
const FAILURE_MESSAGE = 'UI changed without drafts in docs/ui-drafts/ or label no-ui-change'

const PERCENT_RADIUS =
  /rounded-\[[\d.]+%\]|rounded-\(--radius-round\)|border-?radius\s*[:=]\s*(['"]?[\d.]+%|var\(--radius-round\))/i

const splitList = (value, separator = ',') => value.split(separator).filter((item) => item !== '')

export function changedFiles(base, cwd = process.cwd()) {
  const result = spawnSync('git', ['diff', '--name-only', '--no-renames', '-z', `${base}...HEAD`], {
    cwd,
    encoding: 'utf8',
  })
  if (result.status !== 0) throw new Error(`${GIT_DIFF_FAILURE}: ${result.stderr}`)
  return splitList(result.stdout, '\0')
}

export function needsDrafts(files) {
  return files.some((file) => UI_SOURCE.test(file) && !NON_PRODUCTION.test(basename(file)))
}

export function hasDrafts(files, labels) {
  return files.some((file) => file.startsWith(DRAFT_FOLDER)) || labels.includes(OPT_OUT_LABEL)
}

export function findPercentRadius(source) {
  return PERCENT_RADIUS.test(source)
}

function percentRadiusFiles(files) {
  return files.filter(
    (file) =>
      UI_SOURCE.test(file) &&
      !NON_PRODUCTION.test(basename(file)) &&
      existsSync(file) &&
      findPercentRadius(readFileSync(file, 'utf8')),
  )
}

function main() {
  try {
    run()
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}

function run() {
  const { values } = parseArgs({
    options: {
      files: { type: 'string', default: '' },
      base: { type: 'string' },
      labels: { type: 'string', default: '' },
    },
  })
  const files = values.base === undefined ? splitList(values.files) : changedFiles(values.base)
  const labels = splitList(values.labels)
  const offenders = percentRadiusFiles(files)
  offenders.forEach((file) => console.error(`${file}: use --radius-pill, not a % radius`))
  if (offenders.length > 0) process.exit(1)
  if (needsDrafts(files) && !hasDrafts(files, labels)) {
    console.error(FAILURE_MESSAGE)
    process.exit(1)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
