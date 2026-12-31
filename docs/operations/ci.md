# Continuous integration

Workflow: `.github/workflows/ci.yml`, named `ci`. It runs on every pull request and on every push to `main`.

| Job name | Command | Added by | Status |
|---|---|---|---|
| `lint` | `pnpm lint` | #8 | live |
| `typecheck` | `pnpm check:workspaces` and `pnpm typecheck` | #8 | live |
| `unit` | `pnpm test` | #8 | live |
| `integration` | `pnpm test:integration` | #8 | live |
| `e2e` | `pnpm e2e --grep-invert "@axe\|@screenshot"` | #8 | live |
| `build` | `pnpm build` | #8 | live |
| `no-comment` | `pnpm check:no-comments` | #9 | live |
| `depcruise` | `pnpm depcruise` | #10 | live |
| `secrets` | `pnpm test:secrets` and gitleaks scan | #11 | live |
| `audit` | `pnpm audit --prod --audit-level=high` | #12 | live |
| `coverage` | `pnpm check:coverage-floor` and `pnpm test:coverage` | #13 | live |
| `signed-commits` | `node tools/check-signed-commits.mjs` | #14 | live |
| `lighthouse` | `pnpm build`, `pnpm perf:bundle` and `pnpm perf:lighthouse` | #24 | live |
| `axe` | `pnpm e2e --grep @axe` | #22 | live |
| `screenshots` | `pnpm e2e --grep @screenshot` in the Playwright container | #25 | live |
| `ui-drafts` | `node tools/check-ui-drafts.mjs` | #25 | live |
| `lambda-bundle-size` | `pnpm check:lambda-size` | #40 | live |
| `synth` | `pnpm cdk:synth` | none yet | live |

A second workflow, `.github/workflows/dependabot-report.yml`, runs after `ci` on a Dependabot pull request. It writes the changed packages, semver level, changelog link, the policy that applies and the result of each CI job to the run summary. It warns when `pnpm-lock.yaml` did not change.

Each later issue adds its job to `ci.yml` and changes its row to `live`.

The job names are the required checks the repository owner reads on a pull request.

## no-comment check: known false positives

`pnpm check:no-comments` reads each file line by line and has no ignore syntax. These constructs are reported as comments even though they are not. Rewrite the file to avoid them.

| Construct | Why it is flagged | Workaround |
|---|---|---|
| YAML block scalar (`key: \|`) containing ` #` | Block text is not tracked | Move the text to a file, or write it without ` #` |
| TOML multi-line string (`"""`) containing ` #` | Strings end at the end of the line | Use a single-line string with `\n` |
| Shell heredoc body containing ` #` | Heredoc bodies are not tracked | Build the text with `printf` or read it from a file |
| SQL dollar-quoted string (`$$`) containing `--` or `/*` | Dollar quotes are not tracked | Use a normal quoted string, or move the body to a function file |

A byte order mark before a shebang is handled and not flagged.

## Screenshots and UI drafts

Baselines live in `e2e/screenshots/<spec>/<name>-<project>.png`, one per project: `phone`, `tablet-landscape`, `desktop`. They are made only inside the pinned container `mcr.microsoft.com/playwright:v1.66.1-jammy`, the same image the `screenshots` job runs in. `pnpm e2e:update-screenshots` regenerates them there. No tolerance is allowed (`maxDiffPixelRatio: 0`) and a failed screenshot test is not retried.

`ui-drafts` is a separate workflow, `.github/workflows/ui-drafts.yml`. A pull request that changes non-test files under `apps/web/src/` or `packages/ui/src/` fails unless it adds files under `docs/ui-drafts/` or carries the label `no-ui-change`.

## Performance budgets

`tools/performance-budgets.json` is the only place the budget numbers live. `pnpm perf:bundle` gzips the scripts and modulepreload links that `apps/web/dist/index.html` loads and compares the sum with `initialJsGzipBytes`. `pnpm perf:lighthouse` runs Lighthouse three times on the built app with simulated mobile throttling (150 ms RTT, 1638.4 Kbps, 4x CPU) and asserts the median run against `lcpMs`, `cls` and `tbtMs` at level `error`.

Lighthouse cannot measure INP in a page-load run, so total blocking time stands in for the INP budget. INP is checked on the tablet in the release checklist.

Raising a budget needs an ADR in `docs/adr/`. Without Chrome on the machine, set `CHROME_PATH` to the Playwright Chromium path.
