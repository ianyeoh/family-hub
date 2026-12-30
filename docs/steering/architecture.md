---
mode: always
description: Monorepo layout and dependency direction
---

# Architecture and monorepo layout

pnpm workspaces. One lockfile. One root `tsconfig.base.json`. No extra build orchestrator until the build is measurably slow.

```
apps/web/             PWA front end
apps/api/             Lambda handlers: API, webhooks, sync workers, dispatchers
packages/core/        domain rules and types, no I/O
packages/db/          DynamoDB keys and typed queries
packages/connectors/  google, caldav, ics, each behind one connector interface
packages/ui/          shared UI components and design tokens
packages/api-client/ typed fetch client built from the core schemas
infra/                CDK app
e2e/                  Playwright tests
tools/                repo scripts (CI checks, screenshot renderer)
docs/                 all documentation, ADRs, UI drafts, manual test cases
```

## Dependency direction

```
apps/*  ->  packages/connectors, packages/db, packages/ui, packages/api-client  ->  packages/core
infra   ->  nothing in apps/ or packages/ at runtime
```

- `packages/core` imports no other workspace package, no AWS SDK, no DOM, no `fetch`, no `Date.now()`. Pass the clock in.
- Only `packages/core` imports the CRDT library. Why: swapping Yjs for Loro stays a one-package change.
- A package never imports from `apps/`. A package never imports another package's internal files, only its public entry.
- CI runs a dependency check (`dependency-cruiser`) that fails on any edge not drawn above.

## Reuse by a future native app

- Domain rules, types, recurrence, time zones, merge, permissions and the API client live in `packages/`, never in `apps/web`.
- `apps/web` holds only screens, routing and browser glue (service worker, push, storage).
- `packages/core` and the API client run in plain TypeScript with no browser globals.
- The API contract is a typed schema in `packages/core`. Both the handler and the client derive their types from it.

## Boundaries

- Validate and parse input once, at the edge (handler, form, webhook). Inside, use typed values.
- Household isolation: every query and every channel takes the household id from the verified session, never from the request body.
- Stateful and stateless infrastructure live in separate stacks.
- A new top-level folder or package needs an ADR.
