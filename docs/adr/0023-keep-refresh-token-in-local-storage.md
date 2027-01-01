# 0023. Keep the refresh token in local storage

Status: proposed
Date: 2026-12-31
Decided by: the repository owner

## Context

Sign-in (#41) returns Cognito tokens to the page. The adult stays signed in for 30 days, so the refresh token must survive a reload and a closed browser. `security.md` allows a token in `localStorage` only with an ADR.

## Options

| Option | For | Against |
|---|---|---|
| Refresh token in `localStorage`, access and ID tokens in memory | Works with the Cognito API as built. Needs no server route | A script injected into the page can read the refresh token |
| HttpOnly cookie set by a token-exchange route in the `api` Lambda | Script cannot read the token | Needs a new route, CSRF handling and a cookie-bearing Cognito flow. More code in the one Lambda that is not yet built |
| Keep all tokens in memory | Nothing stored | Every reload and every device handback signs in again |

## Decision

Keep the refresh token in `localStorage` under the Cognito client keys. Keep the access and ID tokens in memory only. The strict Content Security Policy from #17 is the guard against injected script. Sign-out revokes the refresh token and removes the stored keys.

## Revocation

- Sign-out calls `RevokeToken` with the stored refresh token. The placeholder access token that stands in for the in-memory one after a reload carries an `origin_jti` claim, because the SDK sends `RevokeToken` only for a token that has one. A unit test fails if the claim is dropped.
- When the call cannot reach Cognito (offline) or Cognito answers 5xx, the refresh token is kept under `family-hub.pending-revoke` after the Cognito keys are removed. The next start sends `RevokeToken` again and removes the key on any answer below 500. Until that succeeds the token is valid on the server for up to 30 days. It is on the device in the same place as before sign-out, so the exposure does not grow.
- Ending a session (revoked or expired refresh token, second 401) removes the session cache, the tokens and the local database through one function, so a handed-back device shows nothing.

## Password change

A password change in the app calls `ChangePassword` only. It does not call `GlobalSignOut`. Other sessions keep their refresh tokens until they expire or are revoked. `GlobalSignOut` would also end the session on the wall tablet, which the adult would have to sign in to again by hand, and the current model has no second factor that makes that exchange safer. The remaining exposure is a stolen refresh token surviving a password change for up to 30 days. Revisit with rotation, which limits what a stolen token is worth.

## Refresh-token rotation

Rotation is off on the web client. The sign-in code was built and tested against a pool without it. Turning it on needs a test that the refresh response replaces the stored token, and a decision on the grace period. #201 tracks both. Until it lands, a stolen refresh token cannot be detected on reuse.

## Consequences

Revisit with a cookie route when the app allows user-supplied rich content, loads a third-party script, or turns on federated sign-in providers (#163). The session cache `family-hub.last-session` holds ids and permissions for one Cognito `sub`, never a token. It is used only when it equals the `sub` of the stored tokens, never straight after sign-in, and is removed whenever a session ends.

`connect-src` in `infra/config/web-security.ts` needs `https://cognito-idp.us-east-1.amazonaws.com` for sign-in to work in a deployed stage. #37 adds it. #201 replaces the AppSync wildcards with exact hosts. The lockout message ("Too many attempts") is shown for a known user only, so repeated failures reveal that a username exists. The issue requires the message, and the risk is accepted.
