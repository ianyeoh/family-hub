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

A pre sign-up trigger (`family-hub-<stage>-pre-sign-up`) acts on `PreSignUp_ExternalProvider` only. It accepts the provider `Google`, and a provider email that is present and verified (`email_verified` true on the Google identity). It finds logins by that email with `ListUsers` (the lower-case form and the form the provider sent, merged), keeps the ones whose own email is verified, and when exactly one remains it calls `AdminLinkProviderForUser` and lets Cognito sign the person in as that user. A login with no verified email is never matched. Stored emails must be lower case, because `ListUsers` compares case-sensitively; #42 normalises on write.

With no match, or with more than one match, the sign-in is refused with "Ask an admin to invite you." No code path writes a user or a household item, so `USER#<sub>` and `MEMBER` items stay one per person.

Silent linking by email match trusts the provider's verified email claim. This is accepted for a family household.

A link made on an invite token alone is not offered. The token reaches the trigger through `clientMetadata`, which the caller controls. It is not bound to the Google identity, and it is not consumed, so one joined token could link several Google accounts to the joiner's login. The trigger therefore ignores any token and fails closed: a sign-in that does not match by verified email is refused, with or without a token. The token half of #162 criterion 2 (join first, then link) moves to #163. #163 must bind the link to the joiner (for example by storing the verified Google email or subject on the invite at join) and consume the invite on the first link, before it enables a carrier.

The role holds `cognito-idp:ListUsers` and `cognito-idp:AdminLinkProviderForUser` on the one pool ARN, and log writes. It has no table access and no environment variables. The pool id is read from the event, so the stack has no cycle. #163 adds the table read back when it adds the token path.

## Consequences

- Palisade: self sign-up stays off. The trigger does not gate `SignUp`; it refuses unmatched federated sign-ins only.
- The trigger runs on every `AdminCreateUser`. A failing function blocks invite joins. The handler returns at once for that source, and the function is in the log group `/aws/lambda/family-hub-<stage>-pre-sign-up`.
- Open for #163: the token path (see Decision), including how a token reaches the trigger; the hosted sign-in page does not pass client metadata. The Google attribute mapping must map `email` and `email_verified`. A person who joined by invite has no email until #42, so until then a Google sign-in for such a login is refused.
- The Auth stack has an alarm `family-hub-<stage>-pre-sign-up-errors`. A metric filter on the trigger log group counts `FEDERATED_LINK` entries with result `failed`, and one in five minutes sends a message to the alarm topic. The topic lives in the Api stack, which depends on Auth, so the alarm names the topic by ARN (`family-hub-<stage>-alarms`) instead of importing it. Refusals do not alarm. A timeout or a crash writes no log entry and is not covered.
- Open for #163: a live check, in the dev account, that a federated first sign-in succeeds with self sign-up off.
- Up to five providers can be linked to one user. A second Google account links to the same login.
