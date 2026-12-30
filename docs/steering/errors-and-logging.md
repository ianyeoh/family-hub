---
mode: match
globs: ["apps/**/*.ts", "apps/**/*.tsx", "packages/**/*.ts", "packages/**/*.tsx"]
description: Typed errors, structured logging, no secrets or personal data in logs
---

# Errors and logging

## Errors

- Expected failures (not found, invalid input, conflict, forbidden) are typed domain errors, such as `EventNotFoundError`. Never throw a bare `Error` or a string.
- Data access returns `null` or a result type for "not found". The service layer turns it into a domain error.
- Handlers map domain errors to status codes in one place. Add no `try/catch` elsewhere unless it adds context or recovers.
- Never swallow an error. No empty `catch`. Either handle it, or rethrow with the cause attached.
- Clients never see stack traces, SQL, keys, ARNs or file paths. They see a stable error code and a short message.
- Every user-facing error message says what happened and what to do next. See `ui-ux.md` for wording.
- A failed save keeps the user's input.
- Retries: only on idempotent operations, with exponential backoff and jitter, and a cap. Queue consumers send poison messages to a dead-letter queue.
- Sync and reminder failures are visible to the user (a broken-sync notice). Silent failure is a bug.

## Logging

- One structured JSON logger from `packages/core`. No `console.*`.
- A log line has: level, message key, request id, household id, and fields. No string concatenation into the message.
- Levels: `error` needs a human to act; `warn` is recovered but unusual; `info` is a business event; `debug` is off in production.
- Never log: tokens, refresh tokens, passwords, VAPID keys, cookies, `Authorization` headers, full request bodies.
- Never log personal data: names, emails, event titles, list items, locations, child profile details. Log ids.
- Redact by allowlist: a logger field not on the allowlist is dropped.
- Every log group has 30-day retention.
- A test asserts that the logger drops a field with a secret-like name.
