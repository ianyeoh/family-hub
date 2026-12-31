# Dependency updates

Dependabot opens update pull requests every Monday for npm and GitHub Actions. Minor and patch npm updates arrive in one group. Each major update gets its own pull request. Each update pull request runs the full CI.

Dependabot reads `pnpm` from `packageManager` in the root `package.json` and supports pnpm 12.

## Audit gate

The `audit` job runs `pnpm audit --prod --audit-level=high`. A high or critical finding in a production dependency fails the job.

When the job fails, take these steps in order and stop at the first that works.

1. Upgrade the dependency to a patched version.
2. Add an entry under `overrides:` in `pnpm-workspace.yaml` that selects only the vulnerable range and names the patched version, and open an issue that names the advisory.
3. Remove the dependency.

## Transitive alerts

Dependabot security updates change direct dependencies only. A vulnerable transitive package that no direct update can reach fails with `security_update_not_possible`. Fix it with an `overrides:` entry in `pnpm-workspace.yaml`. Use a patched version within a major the parent packages can take. Run `pnpm install`, commit `pnpm-lock.yaml`, then run `pnpm audit`.

## Pins

Exact pins stay exact. Dependabot keeps the format of the existing version string.
