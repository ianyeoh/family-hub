import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { describe, it } from 'node:test'
import { fetchPullCommits, findUnverifiedCommits } from './check-signed-commits.mjs'

const makeCommit = (sha, verification) => ({ sha, commit: { verification } })
const verified = (sha) => makeCommit(sha, { verified: true, reason: 'valid' })
const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const pullOptions = { repository: 'o/r', pullNumber: '7', token: 'token-value' }
const routePull = (url, { commits, pages }) => {
  const match = String(url).match(/\/commits\?per_page=\d+&page=(\d+)/)
  return match ? (pages[Number(match[1]) - 1] ?? []) : { commits }
}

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
    const urls = []
    const fetchFn = async (url) => {
      urls.push(String(url))
      return jsonResponse(routePull(url, { commits: 101, pages: [firstPage, [verified('p2-0')]] }))
    }

    const commits = await fetchPullCommits({ fetchFn, ...pullOptions })

    assert.equal(commits.length, 101)
    assert.deepEqual(urls, [
      'https://api.github.com/repos/o/r/pulls/7',
      'https://api.github.com/repos/o/r/pulls/7/commits?per_page=100&page=1',
      'https://api.github.com/repos/o/r/pulls/7/commits?per_page=100&page=2',
    ])
  })

  it('sends the token, accept and version headers and a timeout signal', async () => {
    const seen = []
    const fetchFn = async (url, options) => {
      seen.push(options)
      return jsonResponse(routePull(url, { commits: 0, pages: [[]] }))
    }

    await fetchPullCommits({ fetchFn, ...pullOptions })

    assert.equal(seen.length, 2)
    for (const options of seen) {
      assert.equal(options.headers.Authorization, 'Bearer token-value')
      assert.equal(options.headers.Accept, 'application/vnd.github+json')
      assert.equal(options.headers['X-GitHub-Api-Version'], '2022-11-28')
      assert.ok(options.signal instanceof AbortSignal)
    }
  })

  it('throws with the status when the GitHub API answers 403', async () => {
    const fetchFn = async () => jsonResponse({ message: 'forbidden' }, 403)

    await assert.rejects(fetchPullCommits({ fetchFn, ...pullOptions }), {
      message: 'GitHub API 403',
    })
  })

  it('fails closed when the pull request has more commits than GitHub returned', async () => {
    const pages = [0, 1, 2].map((page) =>
      Array.from({ length: page === 2 ? 50 : 100 }, (_, index) => verified(`c${page}-${index}`)),
    )
    const fetchFn = async (url) => jsonResponse(routePull(url, { commits: 300, pages }))

    await assert.rejects(fetchPullCommits({ fetchFn, ...pullOptions }), {
      message: 'GitHub API lists 250 of 300 commits',
    })
  })

  it('uses the API origin given in the options', async () => {
    const urls = []
    const fetchFn = async (url) => {
      urls.push(String(url))
      return jsonResponse(routePull(url, { commits: 0, pages: [[]] }))
    }

    await fetchPullCommits({ fetchFn, ...pullOptions, apiOrigin: 'http://127.0.0.1:1' })

    assert.ok(urls.every((url) => url.startsWith('http://127.0.0.1:1/repos/o/r/pulls/7')))
  })

  describe('command line', () => {
    const runCli = async (pullCommits, status = 200) => {
      const server = createServer((request, response) => {
        response.statusCode = status
        const body = routePull(request.url, { commits: pullCommits.length, pages: [pullCommits] })
        response.end(JSON.stringify(body))
      })
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
      const env = {
        PATH: process.env.PATH,
        GITHUB_TOKEN: 'secret-token-value',
        GITHUB_REPOSITORY: 'o/r',
        PR_NUMBER: '7',
        GITHUB_API_URL: `http://127.0.0.1:${server.address().port}`,
      }
      const result = await new Promise((resolve) => {
        const child = spawn(process.execPath, ['tools/check-signed-commits.mjs'], { env })
        let stdout = ''
        child.stdout.on('data', (chunk) => (stdout += chunk))
        child.stderr.on('data', (chunk) => (stdout += chunk))
        child.on('close', (code) => resolve({ code, stdout }))
      })
      server.close()
      return result
    }

    it('exits 0 and prints the count when every commit is verified', async () => {
      const result = await runCli([verified('a'.repeat(40)), verified('b'.repeat(40))])

      assert.equal(result.code, 0)
      assert.equal(result.stdout.trim(), '2 commits verified')
    })

    it('exits 1 and names each unverified commit with its reason and the doc path', async () => {
      const unsigned = makeCommit('1234567890abcdef', { verified: false, reason: 'unsigned' })
      const unknown = makeCommit('fedcba9876543210', { verified: false, reason: 'unknown_key' })

      const result = await runCli([verified('a'.repeat(40)), unsigned, unknown])

      assert.equal(result.code, 1)
      assert.equal(
        result.stdout.trim(),
        [
          '1234567 not verified (unsigned)',
          'fedcba9 not verified (unknown_key)',
          'docs/operations/commit-signing.md',
        ].join('\n'),
      )
    })

    it('exits 1 with a one-line error and no token or stack when the API answers 403', async () => {
      const result = await runCli([], 403)

      assert.equal(result.code, 1)
      assert.equal(result.stdout.trim(), 'signed commit check failed: GitHub API 403')
      assert.ok(!result.stdout.includes('secret-token-value'))
    })
  })

  it('fails closed when the pull request has exactly one more commit than GitHub returned', async () => {
    const pages = [0, 1, 2].map((page) =>
      Array.from({ length: page === 2 ? 50 : 100 }, (_, index) => verified(`c${page}-${index}`)),
    )
    const fetchFn = async (url) => jsonResponse(routePull(url, { commits: 251, pages }))

    await assert.rejects(fetchPullCommits({ fetchFn, ...pullOptions }), {
      message: 'GitHub API lists 250 of 251 commits',
    })
  })

  it('returns all commits when the pull request has exactly the 250 GitHub returned', async () => {
    const pages = [0, 1, 2].map((page) =>
      Array.from({ length: page === 2 ? 50 : 100 }, (_, index) => verified(`c${page}-${index}`)),
    )
    const fetchFn = async (url) => jsonResponse(routePull(url, { commits: 250, pages }))

    const commits = await fetchPullCommits({ fetchFn, ...pullOptions })

    assert.equal(commits.length, 250)
  })

  for (const [label, body] of [
    ['is missing', {}],
    ['is not a number', { commits: '2' }],
  ]) {
    it(`fails closed when the commits count on the pull request ${label}`, async () => {
      const fetchFn = async (url) =>
        jsonResponse(String(url).includes('/commits?') ? [verified('a'), verified('b')] : body)

      await assert.rejects(fetchPullCommits({ fetchFn, ...pullOptions }), {
        message: 'GitHub API gave no commit count',
      })
    })
  }

  for (const missing of ['GITHUB_TOKEN', 'GITHUB_REPOSITORY', 'PR_NUMBER']) {
    it(`exits 1 and names the variable when ${missing} is missing`, () => {
      const all = {
        PATH: process.env.PATH,
        GITHUB_TOKEN: 't',
        GITHUB_REPOSITORY: 'o/r',
        PR_NUMBER: '1',
      }
      const env = Object.fromEntries(Object.entries(all).filter(([name]) => name !== missing))

      const result = spawnSync(process.execPath, ['tools/check-signed-commits.mjs'], {
        encoding: 'utf8',
        env,
      })

      assert.equal(result.status, 1)
      assert.equal(result.stdout, `missing ${missing}\n`)
    })
  }
})
