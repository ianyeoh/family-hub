# 0032. Link a federated sign-in to an existing login by verified email

Status: proposed
Date: 2027-01-02
Decided by: the repository owner

## Context

A person who already has a username and password login must not get a second login or a second household record when they first sign in with Google. Self sign-up is off in the pool (Palisade slat `palisade.udd.cognito.userpool.selfregistration_enabled`), so `AllowAdminCreateUserOnly` is `true`. Raised in #162. The Google button and consent flow are #163.

Cognito documents `AllowAdminCreateUserOnly` as the switch for the `SignUp` operation. Its pre sign-up trigger page lists a first sign-in with a trusted identity provider as a separate way a user is created, and the trigger receives the source `PreSignUp_ExternalProvider`. A federated first sign-in therefore does not depend on self sign-up. The pre sign-up trigger also runs for `AdminCreateUser` (the invite join route), so the function passes every other source through unchanged.

## Options

| Option | For | Against |
|---|---|---|
| Pre sign-up trigger links by verified email | Cognito signs the person in as the existing user, same `sub`, no second record | Trusts the provider's verified email. A trigger failure also fails `AdminCreateUser` |
| Link in the API after the first federated sign-in | No trigger on the join path | Cognito has already created a second user, and a linked profile must be deleted first |
| Never link, ask the person to add Google in settings | No trust in the provider email | A signed-out person with a password login cannot use Google |

## Decision

A pre sign-up trigger (`family-hub-<stage>-pre-sign-up`) acts on `PreSignUp_ExternalProvider` only. It accepts the provider `Google`, and a provider email that is present and verified. It finds logins by that email with `ListUsers`, keeps the ones whose own email is verified, and when exactly one remains it calls `AdminLinkProviderForUser` and lets Cognito sign the person in as that user. A login with no verified email is never matched.

With no match the sign-in is refused with "Ask an admin to invite you." With no match and an invite token, the person has first gone through `POST /api/invites/{token}/join` (#148). The trigger then reads the invite, requires it to be claimed, not pending and not expired, and links Google to the login that claim created. No code path writes a user or a household item, so `USER#<sub>` and `MEMBER` items stay one per person.

Silent linking by email match trusts the provider's verified email claim. It also trusts the holder of a joined invite token, who is the person who joined. Both are accepted for a family household.

The role holds `dynamodb:GetItem` on the table, `dynamodb:Query` on `gsi1`, and `cognito-idp:ListUsers` and `cognito-idp:AdminLinkProviderForUser` on the one pool ARN. The pool id is read from the event, so no pool id is in the environment and the stack has no cycle. The auth stack now depends on the data stack for the table.

## Consequences

- Palisade: self sign-up stays off. The trigger does not gate `SignUp`; it refuses unmatched federated sign-ins only.
- The trigger runs on every `AdminCreateUser`. A failing function blocks invite joins. The handler returns at once for that source, and the function is in the log group `/aws/lambda/family-hub-<stage>-pre-sign-up`.
- Open for #163: how the invite token reaches the trigger. The handler reads `clientMetadata.inviteToken`; the hosted sign-in page does not pass client metadata, so #163 must choose the carrier. The Google attribute mapping must map `email` and `email_verified`.
- Open for #163: a live check, in the dev account, that a federated first sign-in succeeds with self sign-up off.
- Up to five providers can be linked to one user. A second Google account links to the same login.
