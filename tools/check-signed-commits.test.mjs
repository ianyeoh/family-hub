import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { describe, it } from 'node:test'
import { fetchPullCommits, findUnverifiedCommits } from './check-signed-commits.mjs'

const makeCommit = (sha, verification) => ({ sha, commit: { verification } })
const verified = (sha) => makeCommit(sha, { verified: true, reason: 'valid' })
const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('F14 signed commit check', () => {
  it('returns nothing when every commit is verified', () => {
    assert.deepEqual(
      findUnverifiedCommits([verified('a'.repeat(40)), verified('b'.repeat(40))]),
      [],
    )
  })

  it('returns the short sha and reason for an unsigned commit', () => {
    const unsigned = makeCommit('1234567890abcdef', { verified: false, reason: 'unsigned' })

    assert.deepEqual(findUnverifiedCommits([verified('a'.repeat(40)), unsigned]), [
      { sha: '1234567', reason: 'unsigned' },
    ])
  })

  it('returns commits whose key is unknown to GitHub with reason unknown_key', () => {
    const unknown = makeCommit('fedcba9876543210', { verified: false, reason: 'unknown_key' })

    assert.deepEqual(findUnverifiedCommits([unknown]), [{ sha: 'fedcba9', reason: 'unknown_key' }])
  })

  it('returns a commit that has no verification field', () => {
    assert.deepEqual(findUnverifiedCommits([{ sha: '0123456789', commit: {} }]), [
      { sha: '0123456', reason: 'missing' },
    ])
  })

  it('reads a second page when the first page holds 100 commits', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => verified(`p1-${index}`))
    const secondPage = [verified('p2-0')]
    const urls = []
    const fetchFn = async (url) => {
      urls.push(String(url))
      return jsonResponse(urls.length === 1 ? firstPage : secondPage)
    }

    const commits = await fetchPullCommits({
      fetchFn,
      repository: 'owner/repo',
      pullNumber: '7',
      token: 'token-value',
    })

    assert.equal(commits.length, 101)
    assert.deepEqual(urls, [
      'https://api.github.com/repos/owner/repo/pulls/7/commits?per_page=100&page=1',
      'https://api.github.com/repos/owner/repo/pulls/7/commits?per_page=100&page=2',
    ])
  })

  it('sends the token, accept and version headers and a timeout signal', async () => {
    let seen
    const fetchFn = async (_url, options) => {
      seen = options
      return jsonResponse([])
    }

    await fetchPullCommits({ fetchFn, repository: 'o/r', pullNumber: '1', token: 'token-value' })

    assert.equal(seen.headers.Authorization, 'Bearer token-value')
    assert.equal(seen.headers.Accept, 'application/vnd.github+json')
    assert.equal(seen.headers['X-GitHub-Api-Version'], '2022-11-28')
    assert.ok(seen.signal instanceof AbortSignal)
  })

  it('throws with the status when the GitHub API answers 403', async () => {
    const fetchFn = async () => jsonResponse({ message: 'forbidden' }, 403)

    await assert.rejects(
      fetchPullCommits({ fetchFn, repository: 'o/r', pullNumber: '1', token: 'token-value' }),
      { message: 'GitHub API 403' },
    )
  })

  it('exits 2 and names the variable when GITHUB_TOKEN is missing', () => {
    const result = spawnSync(process.execPath, ['tools/check-signed-commits.mjs'], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH, GITHUB_REPOSITORY: 'o/r', PR_NUMBER: '1' },
    })

    assert.equal(result.status, 2)
    assert.match(result.stdout, /missing GITHUB_TOKEN/)
  })
})
