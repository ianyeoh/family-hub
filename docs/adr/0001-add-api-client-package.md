# 0001. Add an api-client package

Status: proposed
Date: 2026-12-30
Decided by: the repository owner

## Context

`packages/core` may not use `fetch`. A native app must reuse the typed client that calls the API. The steering folder list has no package for it.

## Options

| Option | For | Against |
|---|---|---|
| Client inside `packages/core` | One package fewer | Breaks the no-`fetch` rule of `core` |
| Client inside `apps/web` | No new package | A native app cannot reuse it |
| Own package `packages/api-client` | Native app reuses it. `core` stays free of `fetch` | One more package to maintain |

## Decision

Add `packages/api-client` as its own package. It builds the typed `fetch` client from the schemas in `packages/core`.

## Consequences

Apps and `e2e` depend on `@family-hub/api-client`. It depends only on `@family-hub/core`. `docs/steering/architecture.md` lists it. Revisit if a second transport is needed.
