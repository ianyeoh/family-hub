---
mode: always
description: What family-hub is and which decisions are fixed
---

# Project context

family-hub is a family planner: a shared calendar and shared lists, shown on a wall tablet and edited mostly from phones. It is a PWA first. Native apps may come later.

## Fixed decisions

- Tablet is an iPad (Safari, Home Screen app) or an Android tablet (Chrome). Design and test for both.
- Calendar is read-only offline. Lists are writable offline.
- Shared lists and events merge with a CRDT. Open source only. The server validates every write.
- Google Calendar syncs first. Apple and Android come later. Per field, the last change wins.
- Backend runs on AWS, built with CDK in TypeScript. Region `us-east-1`. No custom domain for now.
- Members sign in with a username and password. Federated providers such as Google are switched on per stage with the `signInProviders` list (`docs/contracts/CONTRACTS.md`); the list is empty at MVP. A member can have a profile with no sign-in. There are two roles, admin and member (`docs/design/roles.md`).

## Where to look

- Why a thing was decided: `docs/adr/`.
- What a story must do: its issue, written as in `issue-writing.md`.
- AWS account rules: `aws-cdk.md`.

## Rules for using this context

- A decision here changes only through an ADR that the repository owner approves.
- Never assume a household belongs to the repository owner. No real names, events or addresses in code, tests, drafts or logs.
