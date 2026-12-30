---
mode: match
globs: ["**/*.ts", "**/*.tsx"]
description: TypeScript compiler, types, time, async
---

# TypeScript

## Compiler

- `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch` are on in `tsconfig.base.json`. Never relax them in a package.
- ESM only. No `require`, no default exports (named exports rename safely).
- Exported functions have explicit return types.

## Types

- No `any`. Use `unknown` and narrow it. In tests too.
- No `as` casts except `as const`. To go from unknown to typed, parse with a schema (zod).
- No non-null assertion `!`. Handle the absent case.
- Derive types from schemas: `type Event = z.infer<typeof eventSchema>`. One source of truth.
- Model states as discriminated unions, not optional fields: `{ status: 'synced'; at: Date } | { status: 'failed'; reason: SyncFailure }`.
- Handle unions exhaustively with a `never` check in the `default` branch.
- Brand ids so they cannot be mixed: `HouseholdId`, `MemberId`, `EventId`.
- Use `readonly` and immutable updates by default.
- Use `enum`-like `as const` objects or string unions for categories. No raw strings for statuses or roles.

## Time

- Store instants as UTC ISO 8601. Store the IANA zone name next to any recurring or all-day event.
- All-day is a date, not an instant. Never convert it through UTC.
- Never call `new Date()` or `Date.now()` in `packages/core`. Take a `Clock`.

## Async

- No floating promises. Every promise is awaited or returned.
- No `async` function without an `await`.
- Every network call has a timeout.

## Lint

- ESLint with `typescript-eslint` strict type-checked config, `no-console`, `no-restricted-syntax` for comments, `import/no-cycle`.
- Prettier formats. Do not discuss formatting in review.
