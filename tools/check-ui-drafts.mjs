import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'

const UI_SOURCE = /^(apps\/web\/src|packages\/ui\/src)\//
const NON_PRODUCTION = /\.(test|spec|fixture)\./
const DRAFT_FOLDER = 'docs/ui-drafts/'
const OPT_OUT_LABEL = 'no-ui-change'
const FAILURE_MESSAGE = 'UI changed without drafts in docs/ui-drafts/ or label no-ui-change'

const splitList = (value) => value.split(',').filter((item) => item !== '')

export function needsDrafts(files) {
  return files.some((file) => UI_SOURCE.test(file) && !NON_PRODUCTION.test(file))
}

export function hasDrafts(files, labels) {
  return files.some((file) => file.startsWith(DRAFT_FOLDER)) || labels.includes(OPT_OUT_LABEL)
}

function main() {
  const { values } = parseArgs({
    options: { files: { type: 'string', default: '' }, labels: { type: 'string', default: '' } },
  })
  const files = splitList(values.files)
  const labels = splitList(values.labels)
  if (needsDrafts(files) && !hasDrafts(files, labels)) {
    console.error(FAILURE_MESSAGE)
    process.exit(1)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
