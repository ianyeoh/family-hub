import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { changedFiles, findPercentRadius, hasDrafts, needsDrafts } from './check-ui-drafts.mjs'

const SCRIPT = new URL('./check-ui-drafts.mjs', import.meta.url).pathname
const HOME_SCREEN = 'apps/web/src/screens/home/home-screen.tsx'
const DRAFT = 'docs/ui-drafts/today/tablet.png'

const passes = (files, labels = []) => !needsDrafts(files) || hasDrafts(files, labels)
const runCli = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' })

describe('F20 UI draft gate', () => {
  it('fails a web screen change with no drafts and no label', () => {
    assert.equal(passes([HOME_SCREEN]), false)
  })

  it('passes a web screen change that adds a draft', () => {
    assert.equal(passes([HOME_SCREEN, DRAFT]), true)
  })

  it('passes a web screen change that carries the no-ui-change label', () => {
    assert.equal(passes([HOME_SCREEN], ['no-ui-change']), true)
  })

  it('passes a change to a web test and a doc', () => {
    assert.equal(passes(['apps/web/src/routes.test.tsx', 'docs/README.md']), true)
  })

  it('fails a shared component change with no drafts', () => {
    assert.equal(passes(['packages/ui/src/components/button.tsx']), false)
  })

  it('ignores spec and fixture files under UI source', () => {
    assert.equal(
      needsDrafts([
        'packages/ui/src/a.spec.ts',
        'apps/web/src/b.fixture.ts',
        'apps/web/src/c.test.ts',
      ]),
      false,
    )
  })

  it('ignores files outside UI source', () => {
    assert.equal(needsDrafts(['apps/api/src/handler.ts', 'apps/web/package.json']), false)
  })

  it('exits 0 for two docs and no labels', () => {
    const result = runCli('--files', 'a.md,b.md', '--labels', '')

    assert.equal(result.status, 0)
  })

  it('exits 1 with the gate message for a UI change with no drafts', () => {
    const result = runCli('--files', HOME_SCREEN, '--labels', '')

    assert.equal(result.status, 1)
    assert.match(
      result.stderr,
      /UI changed without drafts in docs\/ui-drafts\/ or label no-ui-change/,
    )
  })

  it('exits 0 for a UI change with the label', () => {
    const result = runCli('--files', HOME_SCREEN, '--labels', 'bug,no-ui-change')

    assert.equal(result.status, 0)
  })

  it('ignores a directory named like a test and still checks its files', () => {
    assert.equal(needsDrafts(['apps/web/src/x.test.d/a.tsx']), true)
  })

  it('ignores a test file whose directory is also named like a test', () => {
    assert.equal(needsDrafts(['apps/web/src/x.test.d/a.test.tsx']), false)
  })
})

describe('F20 UI draft gate against git', () => {
  const git = (cwd, ...args) => {
    const result = spawnSync(
      'git',
      [
        '-c',
        'user.name=t',
        '-c',
        'user.email=t@example.test',
        '-c',
        'commit.gpgsign=false',
        ...args,
      ],
      { cwd, encoding: 'utf8' },
    )
    assert.equal(result.status, 0, result.stderr)
  }
  const write = (cwd, file) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true })
    writeFileSync(join(cwd, file), file)
  }
  const makeRepo = (before, change) => {
    const cwd = mkdtempSync(join(tmpdir(), 'ui-drafts-'))
    git(cwd, 'init', '-q', '-b', 'main')
    before.forEach((file) => write(cwd, file))
    write(cwd, 'README.md')
    git(cwd, 'add', '.')
    git(cwd, 'commit', '-q', '-m', 'base')
    git(cwd, 'checkout', '-q', '-b', 'topic')
    change(cwd)
    git(cwd, 'add', '-A')
    git(cwd, 'commit', '-q', '-m', 'change')
    return cwd
  }
  const runIn = (cwd, base) =>
    spawnSync(process.execPath, [SCRIPT, '--base', base, '--labels', ''], { cwd, encoding: 'utf8' })

  it('fails a UI file with a non-ASCII name and no drafts', () => {
    const cwd = makeRepo([], (dir) => write(dir, 'apps/web/src/\u00e9.tsx'))

    const result = runIn(cwd, 'main')
    rmSync(cwd, { recursive: true, force: true })

    assert.equal(result.status, 1)
  })

  it('lists a non-ASCII path unquoted', () => {
    const cwd = makeRepo([], (dir) => write(dir, 'apps/web/src/\u00e9.tsx'))

    const files = changedFiles('main', cwd)
    rmSync(cwd, { recursive: true, force: true })

    assert.deepEqual(files, ['apps/web/src/\u00e9.tsx'])
  })

  it('fails when git diff fails', () => {
    const cwd = makeRepo([], (dir) => write(dir, 'a.md'))

    const result = runIn(cwd, 'missing-ref')
    rmSync(cwd, { recursive: true, force: true })

    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /git diff failed/)
  })

  it('fails a UI file moved out of UI source with no drafts', () => {
    const cwd = makeRepo(['apps/web/src/a.tsx'], (dir) =>
      renameSync(join(dir, 'apps/web/src/a.tsx'), join(dir, 'a.tsx')),
    )

    const files = changedFiles('main', cwd)
    const result = runIn(cwd, 'main')
    rmSync(cwd, { recursive: true, force: true })

    assert.deepEqual([...files].sort(), ['a.tsx', 'apps/web/src/a.tsx'])
    assert.equal(result.status, 1)
  })
})

describe('pill radius check', () => {
  for (const source of [
    'border-radius: 50%;',
    'border-radius:50%',
    "style={{ borderRadius: '50%' }}",
    'className="rounded-[50%]"',
    'className="rounded-(--radius-round)"',
    'border-radius: var(--radius-round);',
  ]) {
    it(`flags a percentage radius: ${source}`, () => {
      assert.equal(findPercentRadius(source), true)
    })
  }

  for (const source of [
    '--radius-round: 50%;',
    '--radius-pill: 9999px;',
    'border-radius: var(--radius-pill);',
    'className="rounded-(--radius-pill)"',
    'className="rounded-(--radius-s)"',
    'width: 50%;',
  ]) {
    it(`accepts a token or pixel radius: ${source}`, () => {
      assert.equal(findPercentRadius(source), false)
    })
  }

  it('exits 1 naming a UI file that rounds by percentage', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'ui-radius-'))
    const file = 'apps/web/src/chip.css'
    mkdirSync(dirname(join(cwd, file)), { recursive: true })
    writeFileSync(join(cwd, file), '.chip { border-radius: 50%; }')

    const result = spawnSync(
      process.execPath,
      [SCRIPT, '--files', `${file},${DRAFT}`, '--labels', ''],
      { cwd, encoding: 'utf8' },
    )
    rmSync(cwd, { recursive: true, force: true })

    assert.equal(result.status, 1)
    assert.match(result.stderr, /apps\/web\/src\/chip\.css: use --radius-pill, not a % radius/)
  })

  it('exits 0 for a UI file that uses the pill token', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'ui-radius-'))
    const file = 'apps/web/src/chip.css'
    mkdirSync(dirname(join(cwd, file)), { recursive: true })
    writeFileSync(join(cwd, file), '.chip { border-radius: var(--radius-pill); }')

    const result = spawnSync(
      process.execPath,
      [SCRIPT, '--files', `${file},${DRAFT}`, '--labels', ''],
      { cwd, encoding: 'utf8' },
    )
    rmSync(cwd, { recursive: true, force: true })

    assert.equal(result.status, 0)
  })
})
