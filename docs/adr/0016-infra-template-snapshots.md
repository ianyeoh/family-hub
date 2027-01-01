# 0016. Snapshot the synthesized CloudFormation templates

Status: proposed
Date: 2026-12-31
Decided by: the repository owner

## Context

`docs/steering/testing.md` bans snapshot tests of large objects. A bump of `aws-cdk-lib` or `cdk-nag` can change the synthesized templates, or the cdk-nag findings, without failing any property assertion. Dependabot PRs for these packages then pass CI with unreviewed template drift.

## Options

| Option | For | Against |
|---|---|---|
| Keep property assertions only | Follows the testing rule | A bump that adds, removes or renames a resource passes unnoticed |
| Snapshot the full templates and the cdk-nag findings | Any drift shows as a reviewable diff in the PR | Large files, and an intended change needs an update of the snapshot |
| Run `cdk diff` against deployed stacks in CI | Shows real drift | Needs AWS credentials in PR builds |

## Decision

Snapshot the synthesized template of each stack in `infra/test/synth-snapshot.test.ts`, stored as files in `infra/test/snapshots/`. The same file asserts that the validation report of the app has no unacknowledged cdk-nag finding. The exception covers `infra/` only. Email addresses are redacted before the comparison.

## Consequences

An `aws-cdk-lib` or `cdk-nag` bump that changes a template shows the change in the pull request diff of the snapshot files. A reviewer reads the diff, then updates the snapshot with `pnpm exec vitest run --project infra infra/test/synth-snapshot.test.ts -u`. Property assertions stay the place for intended rules.
