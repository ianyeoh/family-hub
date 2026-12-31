# 0015. Use a shared AWS dev account with a $10 monthly cap

Status: accepted, budget filter superseded by [0019](0019-budget-filters-by-service.md)
Date: 2026-12-30
Decided by: the repository owner

## Context

Dev runs in an existing AWS account that also holds other projects. No second account has been provided. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| Shared dev account with a `FamilyHub-Dev-` prefix and tags | Available now, CDK bootstrap reused | Co-tenant resources. Rules must be followed |
| Dedicated dev account | Full isolation | Not provided |
| No budget stack | Nothing to build | No early warning on spend |

## Decision

Dev stacks run in the shared account in `us-east-1`. Every stack, name and tag follows the `FamilyHub` convention, and nothing else in the account is touched. `FamilyHub-Dev-Budget` deploys first with a $10 monthly cap and alerts at 50%, 80% and 100%.

## Consequences

AWS has no hard spend cap, so the budget only alerts. No kill-switch Lambda is built. Nothing that bills by the hour is created.
