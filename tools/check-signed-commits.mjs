import { pathToFileURL } from 'node:url'

const API_ORIGIN = 'https://api.github.com'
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

async function fetchPage({ fetchFn, repository, pullNumber, token, page }) {
  const url = `${API_ORIGIN}/repos/${repository}/pulls/${pullNumber}/commits?per_page=${PAGE_SIZE}&page=${page}`
  const response = await fetchFn(url, {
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

export async function fetchPullCommits(options) {
  const commits = []
  for (let page = 1; ; page += 1) {
    const batch = await fetchPage({ ...options, page })
    commits.push(...batch)
    if (batch.length < PAGE_SIZE) return commits
  }
}

async function main() {
  const missing = REQUIRED_VARIABLES.find((name) => !process.env[name])
  if (missing) {
    console.log(`missing ${missing}`)
    process.exit(2)
  }
  const commits = await fetchPullCommits({
    fetchFn: fetch,
    repository: process.env.GITHUB_REPOSITORY,
    pullNumber: process.env.PR_NUMBER,
    token: process.env.GITHUB_TOKEN,
  })
  const unverified = findUnverifiedCommits(commits)
  for (const { sha, reason } of unverified) console.log(`${sha} not verified (${reason})`)
  if (unverified.length > 0) {
    console.log(DOC_PATH)
    process.exit(1)
  }
  console.log(`${commits.length} commits verified`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
