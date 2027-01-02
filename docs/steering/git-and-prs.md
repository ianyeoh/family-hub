---
mode: always
description: Branches, commits, pull requests
---

# Git and pull requests

## Branches

- `main` is the release branch. Branch protection enforces it, admins included: pull request only, signed commits, every CI check passing, branch up to date, conversations resolved. Never push to it, never force-push it, never commit on it. Open a PR from a branch.
- Branch from the latest `main`: `<type>/<issue-id>-<short-slug>`, for example `feat/F11-shared-lists`, `fix/142-reminder-duplicate`.
- Types match commit types below. Delete the branch after merge.

## Commits

- Conventional Commits: `type(scope): imperative summary`, at most 72 characters. Types: `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `build`, `ci`, `perf`.
- Scope is the package or app: `core`, `web`, `api`, `db`, `infra`, `connectors`, `ui`.
- The body says why, when it is not obvious from the diff. It is not a comment substitute: the code still explains itself.
- Commits are signed (SSH signing). Never use `--no-gpg-sign` or `--no-verify`.
- One logical change per commit. The tree builds and tests pass at each commit that is not a deliberate red `test:` commit.
- Stage files by name. Never `git add -A` or `git commit -a`. Build output, `cdk.out`, `.env` and screenshots from scratch runs never get committed.
- Never rewrite history that has been pushed.

## Pull requests

- Small: aim for under 400 changed lines and one story or one slice of it. Split larger work.
- One concern per PR. A refactor is its own PR, not mixed into a feature.
- Title is a conventional commit line.
- The description uses `.github/PULL_REQUEST_TEMPLATE.md`: issue link, what and why, acceptance criteria with test names, screenshots, risks, how it was tested, checklist.
- A UI PR links the approved drafts and shows built screenshots at the same sizes.
- Infra PRs include `cdk diff` output.
- CI must pass: lint, typecheck, unit, integration, e2e, coverage floor, dependency cruise, secret scan, audit.
- At least one review from someone other than the author. See `agent-workflow.md`.
- Rebase on `main` before opening and before merge. Squash-merge so history reads one commit per change.
- For the rest of M0 the repository owner has delegated review and merging to the agent. The agent merges only after an independent reviewer passes, every CI job is green, there is no conflict and the commits are signed. Dependabot pull requests follow `docs/operations/dependency-updates.md`.
