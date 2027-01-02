# 0029. Two roles: admin and member

Status: accepted
Date: 2027-01-02
Decided by: the repository owner

## Context

The household had three roles, and permissions were split into own and any variants. ADR 0017 gated an edit of an event by its owner, so a lower role could not re-assign an event it did not own. Only two roles exist since #263. Raised in #264.

## Options

| Option | For | Against |
|---|---|---|
| Keep the ownership rule with two roles | No change to the append path | Gates members from each other with no role to justify it |
| Make ownership an optional household setting | Flexible | A setting and a branch nobody asked for |
| Drop the ownership rule and keep owner ranges as provenance | One rule: a member edits anything | Owner ranges no longer gate anything |

## Decision

- The roles are `admin` and `member`. The household creator is the first admin.
- A member does everything except administration: removing members, changing roles, invites, making a sign-in for a profile, resetting or removing any PIN or password, household settings, screens, export and deleting the household.
- The last admin cannot be removed or demoted. The API answers `LAST_ADMIN`.
- The append log keeps the owner ranges as provenance for merge. They no longer gate an edit. An edit needs `event:edit`, a delete needs `event:delete`, and a re-assignment is an edit.

The server accepts only `admin` and `member` as stored roles. Any other stored value, including the two retired values of the earlier release, answers 403 `FORBIDDEN` with no permissions. The role migration in `docs/operations/migrate-roles.md` must have run on a stage before this release deploys there. The read alias that mapped the retired values was removed in #299.

This supersedes the ownership rule of ADR 0017. The rest of ADR 0017 stands.

## Consequences

- A member edits, deletes and re-assigns any event.
- Two members who re-assign one event at the same time are both accepted. The owner in the index can differ from the stored `memberId` until the append Lambda covers it, as ADR 0017 records.
- The rules are in `docs/design/roles.md` and `docs/contracts/CONTRACTS.md` section 5.
- A later need for per-member protection of an event needs a new ADR.
