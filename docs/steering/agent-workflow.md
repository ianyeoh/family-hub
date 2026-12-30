---
mode: always
description: Agent roles, review cycle, when to ask, definition of done, hand-off
---

# Agent workflow

## Roles

| Role | Does | Must not |
|---|---|---|
| Author | Plans, writes the test first, writes the code, hands off | Review, test-sign-off or approve own work |
| Reviewer | Checks the diff against the issue, these rules and the tests | Edit the code under review |
| Adversarial reviewer | Tries to break it: bad input, races, offline, other household, role abuse, missing states | Be polite about it, or see the author's notes |
| Tester | Runs the manual cases and records evidence | Fix defects, or run cases for code it wrote |

- Nobody reviews or tests their own work. A fresh session takes each review and test role. Do not reuse a session that saw the author's reasoning.
- A role is a session, not a persona. Rotating names inside one session does not count.
- Reviewers and testers get only: the issue, the acceptance criteria, the diff or build, and these rules. They do not get the author's notes or reasoning. Why: shared reasoning copies shared mistakes.

## Flow

1. Ready: the issue meets the definition of ready (`issue-writing.md`). If not, stop and ask.
2. Plan: write a short plan in the issue. For UI, pass the screenshot gate (`ui-ux.md`) first.
3. Build with TDD (`testing.md`) on a branch from the latest `main`.
4. Self-check: lint, typecheck, tests, coverage floor, no comments, read your own diff.
5. Review round: a fresh reviewer reports findings.
6. Adversarial round: a fresh adversarial reviewer reports findings.
7. Fix, then repeat from step 5 with fresh sessions, until a round returns no blocker and no major.
8. Manual test: a fresh tester runs the cases (`manual-testing.md`).
9. Hand off to the repository owner (format below). The owner approves. Only then does the branch go to a pull request.

## Review findings

- Each finding has: severity, file and line, what is wrong, how to reproduce or prove it, and a suggested fix.
- Severity: blocker (data loss, security, wrong behaviour, missing test), major (breaks a rule here or an acceptance criterion), minor (maintainability), nit (taste).
- The adversarial reviewer must attempt at least: another household's data, a wrong role, malformed input, simultaneous edits, offline then reconnect, a clock change or time zone, and every UI state.
- A finding without evidence is a question. Ask it as a question.
- The author answers every finding: fixed with commit, or disagree with reason. Disagreement on a blocker or major goes to the repository owner.
- Maximum three review rounds per change. A fourth means the plan is wrong. Stop and ask.

## When to stop and ask the repository owner

- The issue is ambiguous, or two acceptance criteria conflict.
- The same step fails twice.
- A finding would change agreed requirements or architecture.
- The change needs a new dependency, a new top-level package, or a new AWS service.
- Anything bills by the hour, touches IAM, deletes data, or touches a resource outside `FamilyHub-*`.
- A secret or real personal data is found anywhere.
- A rule here blocks the work. Never bypass it. Ask for an exception.
- You are about to guess.

Ask one question per message, with the options, your recommendation, and what you will do meanwhile.

## Definition of done

- Every acceptance criterion has a passing automated test or a passing manual case with evidence.
- Red and green test output recorded.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` pass. Coverage floor holds. No comments added.
- For UI: approved drafts exist, the built screens match them at all three sizes, all states are built, axe has zero serious findings.
- Review and adversarial review ended with no open blocker or major.
- Docs under `docs/` updated, ADR added when a decision was made, `docs/README.md` updated.
- Branch is rebased on `main`, commits are conventional and signed, the diff has no unrelated changes.
- Hand-off written.

## Hand-off format

```
Issue: <id and title>
Branch: <name>   Commit: <sha>
What changed: <three lines at most>
Acceptance criteria:
  <criterion> -> <test name or manual case id> -> pass
TDD evidence: red <test name, failure line> / green <summary line>
Checks: lint pass, typecheck pass, tests <n> pass, coverage <core %>/<other %>
Reviews: round <n> reviewer <session>, adversarial <session>: <open findings or none>
Manual cases: <ids> run by <session>, evidence <path>
UI: drafts <path>, built screenshots <path>, agreed by the repository owner <date>
Risks and not checked: <one line each>
Needs from the repository owner: <decision or approval, or none>
```

- Write it so the owner can decide in two minutes without opening the code.
- State what you did not check. Silence reads as "checked".

## Agent boundaries

- Never push to `main`, merge, or deploy. Never run `cdk deploy`, or any command that changes AWS, unless the issue says so and the owner has signed the deploy.
- Never change something in an issue assigned to someone else.
- Never mark your own work done, reviewed or tested.
- Read-only AWS calls are fine. Run `cdk diff`, show it, and wait before any deploy.
