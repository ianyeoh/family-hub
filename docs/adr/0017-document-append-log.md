# 0017. Store shared documents as an append log with an ID index

Status: proposed. Superseded in part by ADR 0029: ownership rule
Date: 2026-12-31
Decided by: the repository owner

## Context

CONTRACTS section 9 assumed that the append Lambda loads the whole document, checks one update against it and stores the update, and that a snapshot is an S3 object. Spike #33 measured that design with a 2,000-event calendar (995,187 B state, 226,282 B gzip) on `nodejs26.x`, `arm64`. Cold append p95 was 1,730 ms and warm append p95 was 1,024 ms, both at 1,024 MB, against targets of 1,500 ms and 300 ms. The load (`Y.applyUpdate`) and the encode (`Y.encodeStateAsUpdate`) of the whole state take the time. The state is 2.4 times the DynamoDB item limit of 400 KB, so it can't be one item either. Raised in #33.

## Options

| Option | For | Against |
|---|---|---|
| Whole-document append at 1,024 MB | One code path, rules run on full state | Fails both targets. Compaction p95 2,036 ms at 512 MB |
| Warm the Lambda or provision concurrency | Removes about 175 ms of init | Doesn't remove the 1.5 s load. Adds monthly cost |
| Smaller documents (about 1,000 events) | Roughly halves the time | Estimate only. Splits the calendar |
| Append log, ID index, DynamoDB snapshots, separate compaction | Append of an edit or a delete never loads the document, and an append that creates an event or an item does (#254, see Consequences). Meets all targets for edits: append at 512 MB, compaction at 1,769 MB (p95 3,324 ms at 512 MB, 1,009 ms at 1,769 MB) | Rules that need values run later. An index to maintain |

## Decision

Documents are stored as an append log of small update items. The design below passed spike #33.

- One partition per household holds `DOC#<docId>` (`seq`, `snapshotSeq`), `UPD#<docId>#<seq>` (one client update), `SNAP#<docId>#<snapshotSeq>#<chunk>` (gzip snapshot chunks of at most 300,000 B) and `YR#<docId>#<client>#<clock>` (the ID index).
- An append is one `TransactWriteItems`: update `DOC#` to `seq + 1` with condition `seq = prev`, put `UPD#`, put the new `YR#` ranges. A lost race cancels the transaction and the handler retries. Five parallel appends gave contiguous seqs with 3 retries in total.
- The append validates the update from its bytes and the ID index, without loading the document. The one exception is an update that creates an event or an item: CONTRACTS section 9 (#254) loads the stored state of that document to refuse a create over an existing id. In a Yjs update a field edit carries no parent and no field name. Both come from the `origin` ID of the value it replaces, so the index maps each live field value to its field names, event and owner. The validator decodes with `Y.decodeUpdate` and finds each `origin` with one `Query` (greatest range start at or below the clock, `Limit 1`, in parallel). It checks size, permission, root name, protected fields, the delete set and unknown origins. Twelve of twelve rule cases passed.
- Compaction runs on the `worker` Lambda at 1,769 MB, off the append path. It reads `DOC#`, the chunks and the tail, writes a new snapshot while it reads the stored index in the same step, moves `snapshotSeq` with a condition, and sets `ttl` on the compacted `UPD#` items. It also rebuilds the index from the compacted document and sets `ttl` on the replaced ranges. This part was not measured in the spike, so the 2,000 ms compaction target stays open for #184.
- Snapshots live in DynamoDB. The daily S3 copy stays as the backup.
- A household calendar document holds at most 4,000 events. This is an estimate: compaction p95 was 1,009 ms at 2,000 events, and the time scales linearly with size. A 4,000-event document wasn't built.

Measured at 2,000 events:

| Step | Memory | p50 / p95 ms | Target ms |
|---|---|---|---|
| Cold append (`Init Duration` + `Duration`) | 512 MB | 735 / 767 | 1,500 |
| Warm append | 512 MB | 34 / 142 | 300 |
| Compaction | 512 MB | 2,087 / 3,324 | 2,000 |
| Compaction | 1,769 MB | 632 / 1,009 | 2,000 |

Client load reads one 226 KB chunk and the tail, then applies them: about 110 ms on a laptop and about 1,050 ms on a CPU as slow as a 512 MB Lambda. No real phone was measured.

## Consequences

- An append that creates an event or an item loads the caller's household document to refuse a create over an existing id (#254). Cost on a laptop with DynamoDB Local: about 50 ms at 500 events and about 130 ms at 2,000 events, against 10 ms for a plain append. On a 512 MB Lambda this may be near 1 s warm at 2,000 events, over the 300 ms warm target. It has not been measured there. Creates that race another append are checked again and retried up to 10 times with jittered pauses, so each retry loads the document again. Follow-up before M3 volume (#256): measure a create on Lambda at 500 and 2,000 events, and if it is over 300 ms warm, replace the load with a conditional `ENT#` marker item per created id in the same transaction. Documents that predate the markers are filled by `apps/api/scripts/backfill-entity-markers.ts`, run before the switch as described in `docs/operations/backfill-entity-markers.md` (#354).
  - The marker design is built behind `appendCheckedUpdate` (`existence: 'marker'`) and is off in production. Core returns `createdIds` from `checkDocumentChange`, and `entityMarkerKey` builds the key. It removes only the document load. The `DOC#` `seq = :seq` condition stays on every append, so a create still contends on the sequence and is retried.
  - Laptop figures (DynamoDB Local, p95): 45 ms load against 12 ms marker at 500 events, 144 ms against 13 ms at 2,000 events, 7 to 10 ms for a plain append. The Lambda figures are not measured yet. Method and results table: `docs/operations/create-latency.md`.
  - Events per update: an update stores at most 100 items, so `2 + ranges + markers <= 100`. With 5.2 ranges per event this lowers the new events per update from about 19 (98 / 5.2) to about 15 (98 / 6.2). With test events of one range each it is 98 against 49, which the integration tests assert.
  - Creates made before the switch have no marker. Backfill one marker per event and item, deleted ones included, before the production path uses markers.
- Edits and deletes hold no document in the append, so projectors that take `before` and `after`, and the end-before-start rule, can't run in the append transaction. They move to a stream consumer (#185). An end before a start is not refused on append: the update is stored, and the projector writes a compensating update.
- An append is one transaction of at most 100 items, so one update carries at most 98 new index ranges, about 19 new events. A larger update returns `DOCUMENT_TOO_LARGE`.
- The index adds 5.2 range items per event and 3 per rename. Cleanup at compaction is #184.
- The validator resolves the `origin`, the `rightOrigin` and the parent of each item through the index. A `rightOrigin` that is unknown, or that belongs to another event or field, is refused. A parent that names another member's event is accepted, because every member may edit any event.
- Two clients that edit one field from the same origin are both accepted. The index keeps both new ranges and the old range, and a later edit resolves through the range of the origin it names.
- An edit of `memberId` needs `event:edit`, which every member holds. The result lists the re-assignment, and the append Lambda writes the new `owner` on the event's ranges in the same transaction. New ranges of that update carry the new owner.
- Two members who re-assign one event at the same time are both accepted. The index owner is the one whose append lands last, and the CRDT may keep the other value. Until that is covered at the append Lambda, the owner in the index can differ from the stored `memberId`.
- A list document needs no index for ownership, because any member or the screen device may edit any item. It uses the same path with the size, role and delete-set checks.
- A household over 4,000 events needs a new decision. Revisit with a measured document.
- Cost of the spike: about 30,000 DynamoDB write units and 450 invocations, under 0.1 USD.
