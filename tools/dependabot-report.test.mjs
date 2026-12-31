import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  changelogLinks,
  diffDependencies,
  formatReport,
  policyFor,
  semverLevel,
} from './dependabot-report.mjs'

const manifest = (dependencies = {}, devDependencies = {}) => ({ dependencies, devDependencies })

test('classifies a bump as major, minor or patch', () => {
  assert.equal(semverLevel('7.18.8', '8.5.5'), 'major')
  assert.equal(semverLevel('4.3.5', '4.4.0'), 'minor')
  assert.equal(semverLevel('4.3.5', '4.3.6'), 'patch')
})

test('classifies a bump from a range prefix and a prerelease', () => {
  assert.equal(semverLevel('^1.2.3', '^2.0.0'), 'major')
  assert.equal(semverLevel('1.2.3', '1.3.0-rc.1'), 'prerelease')
  assert.equal(semverLevel('workspace:*', '1.0.0'), 'unknown')
})

test('lists each changed dependency with its workspace, scope and level', () => {
  const base = new Map([
    ['apps/web/package.json', manifest({ 'react-router': '7.18.8' }, { vite: '8.4.6' })],
    ['infra/package.json', manifest({ 'cdk-nag': '2.38.2' })],
  ])
  const head = new Map([
    ['apps/web/package.json', manifest({ 'react-router': '8.5.5' }, { vite: '8.4.7' })],
    ['infra/package.json', manifest({ 'cdk-nag': '2.38.2' })],
  ])

  assert.deepEqual(diffDependencies(base, head), [
    {
      file: 'apps/web/package.json',
      name: 'react-router',
      from: '7.18.8',
      to: '8.5.5',
      scope: 'runtime',
      level: 'major',
    },
    {
      file: 'apps/web/package.json',
      name: 'vite',
      from: '8.4.6',
      to: '8.4.7',
      scope: 'dev',
      level: 'patch',
    },
  ])
})

test('ignores workspace links and unchanged versions', () => {
  const base = new Map([['a/package.json', manifest({ '@family-hub/core': 'workspace:*' })]])
  const head = new Map([['a/package.json', manifest({ '@family-hub/core': 'workspace:*' })]])

  assert.deepEqual(diffDependencies(base, head), [])
})

test('takes the release notes link from the pull request body', () => {
  const body = 'Bumps [cdk-nag](https://github.com/cdklabs/cdk-nag/tree/HEAD) from 2.38.2 to 3.1.0.'

  const links = changelogLinks('cdk-nag', '3.1.0', body)

  assert.equal(links.releaseNotes, 'https://github.com/cdklabs/cdk-nag/releases')
  assert.equal(links.npm, 'https://www.npmjs.com/package/cdk-nag/v/3.1.0')
})

test('refuses a release notes link outside github.com', () => {
  const links = changelogLinks('x', '1.0.0', 'Bumps [x](https://evil.example/path) from 1 to 2.')

  assert.equal(links.releaseNotes, undefined)
})

test('requires only green CI for a minor or patch bump of a dev tool', () => {
  const change = { scope: 'dev', level: 'minor' }

  assert.equal(policyFor(change), 'merge when every CI job is green')
})

test('requires an impact note and the smoke test for a runtime or major bump', () => {
  const expected = 'impact note and the bundle smoke test, then merge when every CI job is green'

  assert.equal(policyFor({ scope: 'runtime', level: 'patch' }), expected)
  assert.equal(policyFor({ scope: 'dev', level: 'major' }), expected)
})

test('report lists the changes, the suites that ran and a lockfile warning', () => {
  const changes = [
    {
      file: 'infra/package.json',
      name: 'cdk-nag',
      from: '2.38.2',
      to: '3.1.0',
      scope: 'runtime',
      level: 'major',
    },
  ]
  const jobs = [
    { name: 'unit', conclusion: 'failure' },
    { name: 'lint', conclusion: 'success' },
  ]

  const report = formatReport({
    changes,
    jobs,
    changedFiles: ['infra/package.json'],
    body: 'Bumps [cdk-nag](https://github.com/cdklabs/cdk-nag/tree/HEAD) from 2.38.2 to 3.1.0.',
  })

  assert.match(
    report,
    /\| infra\/package\.json \| cdk-nag \| 2\.38\.2 \| 3\.1\.0 \| runtime \| major \|/,
  )
  assert.match(report, /https:\/\/github\.com\/cdklabs\/cdk-nag\/releases/)
  assert.match(report, /\| unit \| failure \|/)
  assert.match(report, /\| lint \| success \|/)
  assert.match(report, /pnpm-lock\.yaml was not changed/)
  assert.match(report, /impact note and the bundle smoke test/)
})

test('report omits the lockfile warning when the lockfile changed', () => {
  const report = formatReport({
    changes: [],
    jobs: [],
    changedFiles: ['package.json', 'pnpm-lock.yaml'],
    body: '',
  })

  assert.doesNotMatch(report, /pnpm-lock\.yaml was not changed/)
})
