# FH-26: Compare Yjs and Loro on scripted clients

Issue: #30. Code branch: `spike/fh-30` (folder `spikes/crdt/`, not merged to `main`).

## Setup

- Node v26.15.0 (the repository engine is `>=26 <27`; the issue text says 22), pnpm 12.31.0, Linux x86_64, 16 cores.
- Packages, exact: `yjs` 13.6.33, `loro-crdt` 1.21.4, `fractional-indexing` 4.0.0, `fast-check` 5.0.1, `vitest` 5.1.2, `tsx` 4.23.18, `esbuild` 0.28.2.
- `spikes/crdt/` has its own `package.json` and lockfile, outside the pnpm workspace. No AWS resource is used.
- Both libraries implement one `SharedDocument` through one shared change plan (`src/plan.ts`), so both store the same shape: `meta`, `items` and `events` maps, with `exdates` and `overrides` as child maps. Loro uses plain maps and no `MovableList`.
- Every random choice comes from a seed. Relay seeds are `base + run index`. The property seed is 20261231.
- Not written: the `meta.schemaVersion` key. A write at construction would be an update no peer receives, and later updates would depend on it.

## Results

| # | Check | Yjs | Loro |
|---|---|---|---|
| 1 | List sessions with equal lists on 3 clients | 10 of 10 | 10 of 10 |
| 1 | List property runs passed | 10,000 of 10,000 | 10,000 of 10,000 |
| 2 | Event sessions (`location` kept, one `title`) | 10 of 10 | 10 of 10 |
| 2 | Event property runs passed | 10,000 of 10,000 | 10,000 of 10,000 |
| 3 | Offline sessions (equal, 5 offline and all online changes present) | 10 of 10 | 10 of 10 |
| 4 | List state after 500 items and 20,000 changes | 622,548 B (fail, limit 500 KB) | 439,364 B (pass) |
| 4 | Median load plus read of that list | 88 ms | 6.9 ms |
| 5 | Canary matches after compaction | 0 in 10 runs | 0 in 10 runs |
| 6 | 11b `location` and `title` both kept | pass | pass |
| 6 | 11c updates in 100 repeated syncs | 0 in 100 | 0 in 100 |
| 6 | 11d moved and cancelled occurrence stored by original `startUtc` | pass | pass |

## Data to record

Encoded size, load and read time (median and p95 of 20 loads, Node):

| Document | Library | State | Gzip | Median | p95 |
|---|---|---|---|---|---|
| List, 500 items, 20,000 changes | Yjs | 622,548 B | 213,716 B | 88.3 ms | 190.2 ms |
| List, 500 items, 20,000 changes | Loro | 439,364 B | 317,229 B | 6.9 ms | 7.9 ms |
| Calendar, 2,000 events, 5,000 changes | Yjs | 995,187 B | 226,282 B | 90.6 ms | 104.5 ms |
| Calendar, 2,000 events, 5,000 changes | Loro | 683,038 B | 436,297 B | 39.3 ms | 61.1 ms |

Bundle (esbuild `--bundle --minify`, browser, ESM; Loro through `loro-crdt/bundler`):

| Library | JS raw | JS gzip | `.wasm` raw | `.wasm` gzip |
|---|---|---|---|---|
| Yjs | 81,997 B | 24,872 B | none | none |
| Loro | 113,026 B | 19,142 B | 2,542,378 B | 1,060,776 B |

Compaction:

- Yjs: reading the state into a new document and encoding it again gives the same size (list 622,548 B, calendar 995,187 B). Deleted and purged content is already gone from the live encoding, so the canary is absent before and after compaction.
- Loro: `doc.export({ mode: 'shallow-snapshot', frontiers: doc.frontiers() })` (loro-crdt 1.21.4). Before it, a plain snapshot holds the canary in 10 of 10 runs. After it, 0 of 10. Sizes after: list 61,017 B (gzip 41,994 B), calendar 451,752 B (gzip 307,640 B). The list reads in 6.4 ms.
- Loro keeps full history in a normal snapshot, so a purge is real only after the shallow snapshot is the stored copy and older updates and snapshots are expired.

Why Yjs is above 500 KB: each edit writes `lastChangedBy` and `lastChangedAt` as well as the field, as CONTRACTS.md section 9 requires. Yjs keeps a small marker for every overwritten map value. The same runs without the two stamp writes (`NO_STAMPS=1`, not the contract behaviour) give Yjs 343,106 B and Loro 268,166 B for the list.

Move:

- Both libraries set the `order` string of the item map. A move needs no work-around in either.
- Two clients can pick the same `order` for different items. Reads sort by `order`, then by `id`, which makes the result equal on all clients. When the neighbours have equal `order`, the new key is built from the next larger one (`orderAt`, 6 lines in `src/random-change.ts`).
- Two clients can move one item at once. The later write by the library's own ordering wins on both.

API notes:

- Yjs: a document needs a unique `clientID`, set by hand here. `doc.on('update')` inside `transact` gives the update bytes. Nested `Y.Map` values overwritten by another client at once replace each other whole. This applies to two clients that create the same `overrides` key together, and is the same in Loro.
- Loro: `commit()` is needed before `export`. `doc.export({ mode: 'update', from: version })` gives the update. An edit that changes nothing is found by comparing `opCount()`. `setPeerId` is needed. Out-of-order updates wait inside `import` until their dependencies arrive.
- Cost of Loro: a 2.5 MB `.wasm` file (1.06 MB gzip) that Yjs does not have.

Final `SharedDocument` parameter shapes for #47 (names from CONTRACTS.md; the spike's shapes are in `spikes/crdt/src/shared-document.ts`):

- `applyLocalChange(change: DocumentChange): Uint8Array`, where every change carries `by` and `at`, and `kind` is one of `item.add`, `item.rename`, `item.tick`, `item.move`, `item.delete`, `item.purge`, `event.add`, `event.setField`, `event.addExdate`, `event.setOverride`. A change aimed at a key the local copy no longer has returns 0 bytes.
- `applyRemoteUpdate(update: Uint8Array): void`, safe to call twice with the same update and in any order.
- `encodeState(): Uint8Array`, `readListItems(): ListItemRecord[]` sorted by `order` then `id`, `readCalendarEvents(): CalendarEventRecord[]` sorted by `id` with `exdates` as a sorted array.
- Extra spike method, not in the interface: `compact(): Uint8Array`.

## Recommendation

By the rule in the issue: Yjs fails check 4 (622,548 B against 500,000 B), so it does not pass checks 1 to 6. Loro passes all six. The recommendation is Loro.

Work-around for Yjs, if the repository owner prefers Yjs: stop writing `lastChangedBy` and `lastChangedAt` on every edit. That brings the list to 343,106 B, but it changes a rule in CONTRACTS.md section 9 and the `audit` Lambda would be the only source of who changed what.

What Loro costs: the 2.5 MB wasm download, and the shallow-snapshot compaction in FH-155 and #33 must replace the Yjs re-encode.

## Not tested

- Real devices and the 2 s tablet limit (#31). Load times are Node on one 16-core Linux host, and the offline, list and event sessions ran at the same time as other load.
- Two clients creating the same `overrides` key together: convergence holds in the property runs, but the loss of one client's fields was not measured.
- Loro shallow-snapshot compaction followed by a client that was offline before the cut-off.
- Updates larger than 256 KB, rate limits, and the Lambda timings (#33).
- Session clients share one process and one logical clock for `at` values.

## Decision

Yjs. The repository owner decided this on 31 December 2026.

- The list-state limit for 500 items and 20,000 changes rises from 500 KB to 1 MB. Yjs measured 622,548 B, which is under 1 MB with 377,452 B to spare.
- Loro adds a 1,060,776 B gzip `.wasm` download. Yjs adds none.
- `lastChangedBy` and `lastChangedAt` stay on every edit (CONTRACTS.md section 9).
- CONTRACTS.md section 9 and `docs/adr/0012-crdt-shared-documents.md` record the choice. #31 tests Yjs on real devices.
