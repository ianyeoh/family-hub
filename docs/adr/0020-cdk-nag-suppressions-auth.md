# 0020. cdk-nag suppressions for the auth stack

Status: proposed
Date: 2026-12-31
Decided by: the repository owner

## Context

The auth stack holds one Cognito user pool on the Essentials plan. Sign-in is by username and password only. Issue #36 sets a minimum length of 12 with no character class rules, no second factor and no Plus plan. Three cdk-nag rules in `AwsSolutions` cannot pass in that setup.

## Options

| Option | For | Against |
|---|---|---|
| Suppress the three rules with a reason | Matches the issue and the Essentials cost | Gaps stay until revisited |
| Require character classes, enable MFA and move to the Plus plan | All rules pass | Longer passwords gain nothing from class rules, MFA needs SMS or an authenticator flow that is out of scope, Plus bills per user |

## Decision

Suppress these rules on the user pool, each with its reason in the code.

| Rule | Why suppressed | Revisit when |
|---|---|---|
| `AwsSolutions-COG1` | Length 12 with no character class rules | The owner asks for class rules |
| `AwsSolutions-COG2` | No MFA: the household signs in with a password only | A second factor is added |
| `AwsSolutions-COG8` | Essentials plan: Plus bills per user | Threat detection is worth the cost |

## Consequences

Self sign-up stays off and accounts come only from `AdminCreateUser`, so the pool is not open to the public. Lockout and temporary passwords stay with Cognito. Raised in #36.
