import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const DEPENDENCY_SECTIONS = [
  ['dependencies', 'runtime'],
  ['optionalDependencies', 'runtime'],
  ['devDependencies', 'dev'],
]
const PACKAGE_NAME = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/
const VERSION = /^[\^~]?(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?$/
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const LOCKFILE = 'pnpm-lock.yaml'
const SIMPLE_POLICY = 'merge when every CI job is green'
const STRICT_POLICY = 'impact note and the bundle smoke test, then merge when every CI job is green'

const parseVersion = (text) => {
  const match = VERSION.exec(text)
  return match && { numbers: match.slice(1, 4).map(Number), prerelease: match[4] !== undefined }
}

export const semverLevel = (from, to) => {
  const before = parseVersion(from)
  const after = parseVersion(to)
  if (!before || !after) return 'unknown'
  if (after.prerelease) return 'prerelease'
  const index = before.numbers.findIndex((value, position) => value !== after.numbers[position])
  return ['major', 'minor', 'patch'][index] ?? 'unknown'
}

const sectionEntries = (manifest) =>
  DEPENDENCY_SECTIONS.flatMap(([section, scope]) =>
    Object.entries(manifest?.[section] ?? {}).map(([name, version]) => ({ name, version, scope })),
  )

const changesInFile = (file, baseManifest, headManifest) => {
  const before = new Map(sectionEntries(baseManifest).map((entry) => [entry.name, entry.version]))
  return sectionEntries(headManifest)
    .filter(({ name, version }) => before.has(name) && before.get(name) !== version)
    .filter(({ name }) => PACKAGE_NAME.test(name))
    .map(({ name, version, scope }) => ({
      file,
      name,
      from: before.get(name),
      to: version,
      scope,
      level: semverLevel(before.get(name), version),
    }))
}

export const diffDependencies = (base, head) =>
  [...head].flatMap(([file, manifest]) => changesInFile(file, base.get(file), manifest))

export const changelogLinks = (name, version, body) => {
  const repository = new RegExp(
    `\\[${escapeRegExp(name)}\\]\\((https://github\\.com/[\\w.-]+/[\\w.-]+)[/)]`,
  ).exec(body)?.[1]
  const releaseNotes = repository && `${repository}/releases`
  return { releaseNotes, npm: `https://www.npmjs.com/package/${name}/v/${version}` }
}

export const policyFor = ({ scope, level }) =>
  scope === 'dev' && (level === 'minor' || level === 'patch') ? SIMPLE_POLICY : STRICT_POLICY

const changeRow = (change, body) => {
  const links = changelogLinks(change.name, change.to.replace(/^[\^~]/, ''), body)
  const link = links.releaseNotes ?? links.npm
  const cells = [change.file, change.name, change.from, change.to, change.scope, change.level]
  return `| ${cells.join(' | ')} | ${link} | ${policyFor(change)} |`
}

const lockfileWarning = (changes, changedFiles) =>
  changes.length > 0 && !changedFiles.includes(LOCKFILE)
    ? [`${LOCKFILE} was not changed: \`pnpm install --frozen-lockfile\` fails on this branch.`, '']
    : []

export const formatReport = ({ changes, jobs, changedFiles, body }) =>
  [
    '## Dependency update report',
    '',
    ...lockfileWarning(changes, changedFiles),
    '| File | Package | From | To | Scope | Level | Changelog | Required before merge |',
    '|---|---|---|---|---|---|---|---|',
    ...changes.map((change) => changeRow(change, body)),
    '',
    '| Suite | Result |',
    '|---|---|',
    ...jobs.map((job) => `| ${job.name} | ${job.conclusion ?? 'running'} |`),
    '',
  ].join('\n')

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })

const readManifest = (sha, file) => {
  try {
    return JSON.parse(git('show', `${sha}:${file}`))
  } catch {
    return undefined
  }
}

const main = () => {
  const { BASE_SHA, HEAD_SHA, PR_BODY_FILE, JOBS_FILE } = process.env
  const changedFiles = git('diff', '--name-only', BASE_SHA, HEAD_SHA).split('\n').filter(Boolean)
  const manifests = changedFiles.filter((file) => file.endsWith('package.json'))
  const pairs = (sha) => new Map(manifests.map((file) => [file, readManifest(sha, file)]))
  const changes = diffDependencies(pairs(BASE_SHA), pairs(HEAD_SHA))
  const jobs = JSON.parse(readFileSync(JOBS_FILE, 'utf8'))
  const body = readFileSync(PR_BODY_FILE, 'utf8')
  process.stdout.write(formatReport({ changes, jobs, changedFiles, body }))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
