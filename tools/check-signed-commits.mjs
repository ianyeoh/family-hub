import { pathToFileURL } from 'node:url'

const DEFAULT_API_ORIGIN = 'https://api.github.com'
const PAGE_SIZE = 100
const REQUEST_TIMEOUT_MS = 10000
const SHORT_SHA_LENGTH = 7
const DOC_PATH = 'docs/operations/commit-signing.md'
const REQUIRED_VARIABLES = ['GITHUB_TOKEN', 'GITHUB_REPOSITORY', 'PR_NUMBER']

export function findUnverifiedCommits(commits) {
  return commits
    .filter((entry) => entry.commit?.verification?.verified !== true)
    .map((entry) => ({
      sha: entry.sha.slice(0, SHORT_SHA_LENGTH),
      reason: entry.commit?.verification?.reason ?? 'missing',
    }))
}

async function fetchJson({ fetchFn, apiOrigin, token, path }) {
  const response = await fetchFn(`${apiOrigin}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`GitHub API ${response.status}`)
  return response.json()
}

async function fetchCommitPages(options) {
  const { repository, pullNumber } = options
  const commits = []
  for (let page = 1; ; page += 1) {
    const path = `/repos/${repository}/pulls/${pullNumber}/commits?per_page=${PAGE_SIZE}&page=${page}`
    const batch = await fetchJson({ ...options, path })
    commits.push(...batch)
    if (batch.length < PAGE_SIZE) return commits
  }
}

export async function fetchPullCommits(options) {
  const withOrigin = { apiOrigin: DEFAULT_API_ORIGIN, ...options }
  const pull = await fetchJson({
    ...withOrigin,
    path: `/repos/${options.repository}/pulls/${options.pullNumber}`,
  })
  const commits = await fetchCommitPages(withOrigin)
  if (!Number.isInteger(pull.commits)) throw new Error('GitHub API gave no commit count')
  if (pull.commits > commits.length) {
    throw new Error(`GitHub API lists ${commits.length} of ${pull.commits} commits`)
  }
  return commits
}

export async function runCheck({ env, fetchFn, log }) {
  const missing = REQUIRED_VARIABLES.find((name) => !env[name])
  if (missing) {
    log(`missing ${missing}`)
    return 1
  }
  try {
    const commits = await fetchPullCommits({
      fetchFn,
      apiOrigin: env.GITHUB_API_URL || DEFAULT_API_ORIGIN,
      repository: env.GITHUB_REPOSITORY,
      pullNumber: env.PR_NUMBER,
      token: env.GITHUB_TOKEN,
    })
    const unverified = findUnverifiedCommits(commits)
    for (const { sha, reason } of unverified) log(`${sha} not verified (${reason})`)
    if (unverified.length === 0) {
      log(`${commits.length} commits verified`)
      return 0
    }
    log(DOC_PATH)
    return 1
  } catch (error) {
    log(`signed commit check failed: ${error.message}`)
    return 1
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCheck({ env: process.env, fetchFn: fetch, log: console.log })
}
