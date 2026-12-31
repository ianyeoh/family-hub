# Dependency updates

Dependabot opens update pull requests every Monday for npm and GitHub Actions. It reads the workspace from the root directory only. Root `/` covers every workspace package and updates `pnpm-lock.yaml`. A per-package directory updates one `package.json` and leaves the lockfile behind, so `pnpm install --frozen-lockfile` fails on every job.

Minor and patch updates arrive in three groups: `aws-cdk` (`aws-cdk`, `aws-cdk-lib`, `constructs`), `dev-minor-patch` and `runtime-minor-patch`. Each major update gets its own pull request. TypeScript majors are ignored. Remove the ignore in `.github/dependabot.yml` once the `typescript-eslint` peer range for `typescript` includes the new major.

Dependabot reads `pnpm` from `packageManager` in the root `package.json` and supports pnpm 12.

## Merge policy

For the rest of M0 the repository owner has delegated review and merging to the agent. The agent merges a pull request only after an independent reviewer passes it, every CI job is green, there is no conflict and the commits are signed. Dependabot pull requests also follow the table below.

| Update | Required before merge |
|---|---|
| Patch or minor of a dev dependency | Every CI job green |
| Any runtime dependency, or any major | Written impact note on the pull request, the bundle smoke test (`e2e/tests/bundle-smoke.spec.ts`, run by the `e2e` job) green, every CI job green |
| Major that needs code changes | Not merged. A normal issue and pull request carries the change |

Rules that never bend:

- Never merge on red CI.
- Never weaken a test, a threshold or `coverage-floor.json` to make an update pass.
- Licence rules in `docs/steering/dependencies.md` apply: MIT, Apache-2.0, BSD or ISC. A dev-only package may be MPL-2.0.
- Exact pins stay exact.

The impact note names the packages the update touches, the changelog entries that affect this repository, and the suites that exercise them.

## What the suites prove

| Change | Suite that fails on a bad bump |
|---|---|
| React, react-dom, react-router | `unit` (jsdom tests of the shell and routes), `e2e` bundle smoke test |
| Tailwind, Radix, `@family-hub/ui` | `unit` component tests, `e2e` smoke test of the built stylesheet |
| vite, vite-plugin-pwa | `build`, `e2e` (manifest, service worker, offline) |
| vitest, jsdom | `unit`, `coverage` |
| TypeScript, typescript-eslint, eslint | `typecheck`, `lint` |
| aws-cdk-lib, constructs | `unit` infra assertions, template snapshots, `synth` job |
| cdk-nag | `unit` cdk-nag tests, validation report test, `synth` job |

## Update report

After `ci` completes on a Dependabot pull request, the `dependabot-report` workflow writes the changed packages, semver level, changelog link, the policy that applies and the result of each CI job to the run summary. It warns when `pnpm-lock.yaml` did not change.

## Audit gate

The `audit` job runs `pnpm audit --prod --audit-level=high`. A high or critical finding in a production dependency fails the job.

When the job fails, take these steps in order and stop at the first that works.

1. Upgrade the dependency to a patched version.
2. Add an entry under `overrides:` in `pnpm-workspace.yaml` that selects only the vulnerable range and names the patched version, and open an issue that names the advisory.
3. Remove the dependency.

## Transitive alerts

Dependabot security updates change direct dependencies only. A vulnerable transitive package that no direct update can reach fails with `security_update_not_possible`. Fix it with an `overrides:` entry in `pnpm-workspace.yaml`. Use a patched version within a major the parent packages can take. Set the override to the first patched version. An override below it blocks Dependabot with `security_update_not_possible`. Run `pnpm install`, commit `pnpm-lock.yaml`, then run `pnpm audit`.

## Pins

Exact pins stay exact. Dependabot keeps the format of the existing version string.
