# 0014. Deploy to dev from GitHub through OIDC

Status: proposed
Date: 2026-12-30
Decided by: the repository owner

## Context

Only a dev account exists. Deploys must hold no long-lived keys and must not create stacks per pull request. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| GitHub OIDC role. Deploy dev on merge. Pull requests run `cdk diff` only | No stored keys. Read-only role on pull requests | Role trust must be scoped to the repository and environment |
| Long-lived access keys in GitHub secrets | Simple setup | A leaked key is valid until rotated |
| A stack per pull request | Live preview of each change | Cost, orphaned stacks after failed runs |

## Decision

GitHub Actions assumes an AWS role through OIDC. Merge to `main` deploys the dev stage. Prod deploys only after a manual approval and once a prod account exists. The prod stage fails at synth until then.

## Consequences

One CDK app, one stack per concern, stateful stacks apart from stateless ones. The account id is pinned per stage and checked before deploy.
