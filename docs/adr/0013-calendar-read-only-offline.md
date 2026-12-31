# 0013. Keep the calendar read-only offline and lists writable

Status: accepted
Date: 2026-12-30
Decided by: the repository owner

## Context

Offline calendar edits meet the sync conflicts with Google and are rarely needed. Shared lists are used in stores with poor signal. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| App shell cache and outbox | Simple | Own replay logic and rejected-write cases |
| Sync engine library (Replicache, PowerSync, ElectricSQL) | Full local-first | Learning cost and vendor risk |
| Local copy as a shared document | Edits apply at once and merge on reconnect | iOS can clear local storage |

## Decision

The calendar is read-only offline. Lists are writable offline. The local copy of a list is its shared document in IndexedDB, and pending updates send on reconnect. The service worker caches the app shell only.

## Consequences

Stale warnings show at 2 minutes and 15 minutes without server contact. Send updates at once when online and show `not yet saved` while pending. Schema changes only add fields.
