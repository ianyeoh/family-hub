---
mode: always
description: No comments, DRY, KISS, naming, file and function size
---

# Code quality

## No comments

- Write no comments in any file: source, tests, CSS, YAML, JSON-with-comments, SQL, scripts.
  Why: comments drift from the code and are used to excuse code that should be fixed.
- `eslint-disable`, `@ts-ignore`, `@ts-expect-error` and `TODO` are comments. They are banned too. Fix the cause or file an issue.
- Shebang lines and other syntax a tool requires are not comments.
- CI fails on any comment token outside that exception.

Instead of a comment:

| You feel like writing a comment because | Do this |
|---|---|
| A name is unclear | Rename it until the comment is unnecessary |
| A block does several things | Extract functions named for each step |
| A condition is cryptic | Extract it into a named boolean or function: `isWithinQuietHours(now)` |
| A number or string is magic | Name it: `const REMINDER_LOOKAHEAD_MINUTES = 15` |
| A rule is surprising | Write a test whose name states the rule |
| A decision needs a reason | Write an ADR in `docs/adr/` and name the function after the decision |
| A workaround exists | Isolate it in a function named for the problem, and open an issue |
| An API needs usage notes | Express it in types, then put usage in `docs/` |

## Documentation

- All documentation lives under `docs/`. No README per package, no markdown beside source.
- Exceptions: the root `README.md`, a short overview for human readers (what it is, status, quick start, checks, layout, contributing, security, license) with agent guidance kept in `AGENTS.md` and `docs/steering/`, the harness pointer files listed in `docs/steering/README.md`, `.github/PULL_REQUEST_TEMPLATE.md`. Pointer files hold no rule text.
- `docs/README.md` indexes every document. A new document is added to it in the same change.

## Design

- KISS: take the simplest design that passes the tests. Do not add an option, hook or layer nobody asked for.
- DRY applies to knowledge, not to text. Merge duplicates when they change for the same reason. Keep similar code that changes for different reasons.
- Remove duplication at the second copy if the rule is business logic, at the third if it is plumbing.
- Delete dead code. Do not comment it out. Git keeps history.

## Functions

- A function does one thing, at one level of abstraction.
- A function is at most 20 lines and at most 3 parameters. More than 3: pass a named object.
- Nesting is at most 2 levels. Use early returns.
- No boolean flag parameters. Split into two functions.
- A function either returns a value or causes an effect, not both. Name effects with a verb: `saveEvent`, `sendReminder`.
- Pure logic is separate from I/O. Pure logic goes in `packages/core`.

## Names

- A name says what the thing is or does, in domain words: `Household`, `Member`, `CalendarEvent`, `ListItem`, `Reminder`.
- No `data`, `info`, `util`, `helper`, `manager`, `handler2`, `temp`, or single letters outside a three-line lambda.
- Booleans read as questions: `isOverdue`, `hasGuestAccess`.
- Units go in the name when not obvious: `timeoutMs`, `ttlSeconds`.
- No abbreviations except `id`, `url`, `ics`, `crdt`.
- One word per concept across the codebase. If it is `Member` in one place, it is never `User` or `Person` elsewhere.

## Files

- One concept per file. The file name is the kebab-case name of its main export: `recurrence-expander.ts` exports `expandRecurrence`.
- Name by what it is, not by layer or kind: no `utils.ts`, `helpers.ts`, `common.ts`, `types.ts`, `misc.ts`.
- A file over 200 lines is split by concept.
- No barrel `index.ts` except the public entry of a package in `packages/`.
- A test sits next to its subject as `<subject>.test.ts`. End-to-end tests live in `e2e/`.
- Magic values and settings live in one `config` module per package.

## Before you finish

- Run `pnpm lint`, `pnpm typecheck` and `pnpm test`. All must pass.
- Read your own diff. Remove anything you would flag in someone else's.
