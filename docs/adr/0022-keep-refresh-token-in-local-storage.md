# 0022. Keep the refresh token in local storage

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

## Consequences

Revisit with a cookie route when the app allows user-supplied rich content or a third-party script. The session cache `family-hub.last-session` holds ids and permissions only, never a token, and is removed on sign-out.
