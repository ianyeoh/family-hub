# 0011. Sign in with Cognito and Google

Status: accepted
Date: 2026-12-30
Decided by: the repository owner

## Context

Members with a sign-in use Google or a username. A member can also have a profile with no account. There are two roles, admin and member. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| Cognito user pool, Essentials tier, Google federation, email code | Free to 10,000 monthly users. Works with JWT checks | Login pages partly styleable. Settings are hard to change later |
| Own auth in Lambda | Full control of every detail | Own email-link flow, token signing and session code |
| Other managed auth (Clerk, Auth0, Supabase) | Managed | Another vendor and cost outside AWS |

## Decision

Cognito Essentials with Google federation and an email one-time code as backup. Household and role data live in DynamoDB. The tablet pairs with its own scoped device token, not Cognito.

## Consequences

Sign-in pages use the Cognito prefix domain. Keep identity data minimal, because custom attributes cannot be removed. The redirect from an iOS Home Screen app needs a spike check.

Self sign-up stays off in the pool (Palisade slat `palisade.udd.cognito.userpool.selfregistration_enabled`). A public join route creates each account with `AdminCreateUser` from a valid invite token, with a temporary password that the browser replaces with the typed password directly at Cognito.
