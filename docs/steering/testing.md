---
mode: always
description: TDD, test pyramid, mocks, flaky tests, coverage
---

# Testing

## TDD: red, green, refactor

1. Red. Write one failing test for one behaviour. Run it. It must fail for the right reason (missing behaviour, not a typo or import error). Keep the failure output.
2. Green. Write the least code that passes. Nothing the test does not demand.
3. Refactor. Clean names and structure with the tests green. Run them after every step.

- No production code without a failing test first. Exceptions: pure infrastructure scaffolding, config, and type-only changes.
- A bug fix starts with a test that reproduces the bug and fails.
- Commit red and green separately when practical: `test: ...` then `feat: ...`. The red commit proves the test was written first.
- The hand-off for any code change includes the red output and the green output (see `agent-workflow.md`).

## Tests are the specification

- A test name states a behaviour in domain words, in full: `keeps both edits when two people add items to one list at once`.
- Pattern: `<subject> <does or does not> <outcome> when <condition>`. No `test1`, no `works`, no function names.
- One behaviour per test. If you write "and" twice in a name, split it.
- Structure: arrange, act, assert, separated by one blank line. No comments marking them.
- Build test data with factories (`makeEvent({ title })`). A test shows only the fields that matter to it.
- A test reads without opening other files.
- Each acceptance criterion in an issue maps to at least one automated test, or to a manual case when it cannot be automated. The describe block names the story id: `describe('F11 shared lists', ...)`.

## The pyramid

| Layer | Tool | Scope | Share | Speed |
|---|---|---|---|---|
| Unit | Vitest | One function or module in `packages/core`, no I/O | most | milliseconds |
| Integration | Vitest + DynamoDB Local + fake Google server + Radicale | Handler to real table, connectors against fakes | some | seconds |
| Infra | CDK `assertions` | Stack properties (no public bucket, log retention, no NAT) | few | seconds |
| End-to-end | Playwright (Chromium and WebKit) | A user path in a real browser | fewest | tens of seconds |
| Manual | Subagent tester, then the repository owner on real devices | What automation cannot judge | per release | minutes |

- Test at the lowest layer that can catch the bug. Push logic down into `packages/core`.
- Do not duplicate: an end-to-end test covers the path, not every branch.

## What must be tested

- Every exported function in `packages/core`: the happy path, each error and each edge.
- Recurrence, time zones, daylight saving, all-day events, month ends, leap days.
- CRDT convergence by property tests: random concurrent edits on two or three copies end equal. Updates applied twice or in any order give the same result.
- Authorisation: each route runs for the admin and the member role. It denies another household, a member on an admin-only route, a stored role the server does not know, and no token.
- A new API route is added to apps/api/src/isolation/route-cases.ts in the same change; CI fails without it.
- Every state in `ui-ux.md`: empty, loading, error, offline or stale.
- Offline rules: calendar edits blocked offline, list edits allowed and merged on reconnect.
- Connector behaviour from recorded fixtures: token expiry, rate limit, partial failure, duplicate delivery.
- Reminders fire once, for the right people, at the right minute, and are cancelled on delete.
- Export and delete cover each stored kind of data.
- Accessibility: axe on each changed screen, zero serious findings.

## Mocks

- Never mock what you own. Use the real module, real `packages/core`, real handler, and DynamoDB Local instead of a mocked SDK.
- Fake only at the edge of the system: Google and Apple servers (recorded fixtures), the clock, randomness, network failure, push services, and the AWS services DynamoDB Local cannot run.
- Prefer a fake (a small working stand-in) over a mock that checks calls.
- Assert on outcomes and state, not on which function was called.
- A test that breaks when you rename a private function is a bad test. Delete or rewrite it.
- Freeze the clock. Seed randomness. No `setTimeout` waits: wait on a condition.

## Browser tests

- Locate by role and accessible name first (`getByRole`). It proves the control is accessible. Use `data-testid` only where no accessible name exists, such as a calendar cell.
- Take screenshots with animations off, the clock frozen and fixed seed data.
- Run at 390x844 (phone), 1180x820 (tablet landscape) and 1280x800 (desktop).

## Flaky tests

- A flaky test is a bug. Never fix it by retrying, lengthening a timeout, or `skip`.
- CI does not retry failed tests.
- On a flake: reproduce it, find the cause (time, order, shared state, network, animation), and fix the cause or delete the test. Do it before any further feature work on that area.
- If the fix cannot land the same day, quarantine it in `docs/testing/quarantine.md` with an issue, an owner and a date. Quarantine lasts at most 7 days, then fix or delete.
- Each test creates its own data and cleans up. Tests pass in any order and in parallel.

## Coverage

- Coverage is a floor, not a goal. CI fails below: 90% lines and branches in `packages/core`, 80% elsewhere. The floor only goes up.
- Never write a test to raise the number. A test with no meaningful assertion is worse than none.
- Reviewers read coverage of the changed lines, not the total.

## Test hygiene

- No `.only`, `.skip` or `.todo` merged.
- Tests do not touch real AWS, real Google, or the network. A test that does is an integration test and runs against the fakes.
- No snapshot tests of large objects. Assert the fields you care about.
