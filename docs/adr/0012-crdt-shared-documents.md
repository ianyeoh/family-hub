# 0012. Merge shared documents with an open-source CRDT

Status: accepted
Date: 2026-12-30
Decided by: the repository owner

## Context

Several people and the tablet edit one list or event at once, online or offline, with no always-on server. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| Open-source CRDT (Yjs, Loro, Automerge) | Per-field merge. Offline edits merge in any order and twice | Updates are opaque to a role check |
| Server-side field merge | Simple. Trivial audit log | No text merge or presence |
| Operational transform (ShareDB) | Proven for text | Needs a long-running server |

## Decision

Shared lists and events are CRDT documents from an open-source library. The library is Yjs, chosen after the comparison in `docs/spikes/FH-26-compare-yjs-loro-scripted-clients.md`. The server validates every write by role and household.

## Consequences

Google and Apple calendars keep the last change per field. Only `packages/core` imports the library. A 30-day audit trail and a real delete are kept outside the document.

Each live copy of a document needs its own `clientId`. Two live copies with one `clientId` write conflicting operations that Yjs cannot merge. The library gets a 32-bit number hashed from the `clientId` string by code point.
