---
mode: always
description: Secrets, input, authorisation, AWS, privacy
---

# Security

This app holds a family's schedule and children's details. Treat every household's data as private.

## Secrets

- No secret in code, tests, fixtures, docs, logs, screenshots, commit messages or PR text.
- Secrets live in SSM Parameter Store as SecureString. Lambdas read them at cold start.
- `.env.example` has placeholder values only. `.env` is git-ignored.
- No long-lived access keys anywhere. A deploy pipeline, if the owner adds one, authenticates with GitHub OIDC.
- If a secret leaks, stop, tell the repository owner, and rotate it. Deleting the commit is not enough.
- Secret scanning (`gitleaks`) runs in a pre-commit hook and in CI.

## Input

- Parse every external input (request body, query, header, webhook, imported ICS, CRDT update, Google response) with a schema at the boundary. Reject on failure.
- Set length limits, numeric ranges and a maximum page size on every input.
- Validate ids by format before they reach a query.
- Imported calendar text is untrusted. Render it as text, never as HTML.
- No string-built queries or shell commands. Use typed key builders.

## Authorisation

- Every route requires a verified token. Never decode without verifying.
- The household id and member id come from the verified session. Never from the body or path alone.
- Check role (adult, child, guest) in one authorisation layer before the handler logic.
- The server validates every CRDT update against the writer's role and household before storing it.
- A cross-household access test exists for every route and every channel. A new route without one is not done.

## AWS

- Least privilege. Each Lambda role lists the exact actions and resource ARNs it needs. No `*` action, no `*` resource without a written reason in an ADR.
- Block public access on every S3 bucket. The web bucket is reached only through CloudFront with origin access control. HTTPS only.
- Encrypt data at rest. Stateful resources use `RemovalPolicy.RETAIN`, point-in-time recovery and deletion protection.
- Anything new that bills by the hour (NAT gateway, WAF, provisioned capacity) needs the repository owner's yes first.
- Never touch AWS resources outside `FamilyHub-*`.

## Web

- A strict Content Security Policy and the standard security headers are set at CloudFront.
- Tokens are not stored in `localStorage` where an HttpOnly cookie works. Where one cannot, say why in an ADR.
- Service worker caches the app shell only. It never caches authenticated API responses beyond the offline document store.
- Dependency audit runs in CI. See `dependencies.md`.

## Privacy

- Collect the least data that works. Children's profiles need no email or phone.
- Export (ICS, CSV, JSON) and 30-day-grace delete must cover every new kind of stored data.
- Test data is fake. No real names or events.
