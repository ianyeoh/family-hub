# FH-111 Lambda append and compaction with a 2,000-event calendar

Spike #33. Run 31 Dec 2026, us-east-1, Lambda `nodejs26.x` `arm64`, Yjs 13.6.33. Fixture: 2,000 events, 995,187 B of state, 226,282 B gzipped. Stacks `FamilyHub-Dev-Spike33-Append` (whole-document append) and `FamilyHub-Dev-Spike33b-AppendLog` (append log). The decision is in `docs/adr/0017-document-append-log.md`.

## Whole-document append (first design)

The append loads the document, applies the update, checks the rules and encodes the state.

| Check | Size | p95 ms | Target ms | Result |
|---|---|---|---|---|
| Cold append | 512 MB | 3,021 | 1,500 | Fail |
| Cold append | 1,024 MB | 1,730 | 1,500 | Fail |
| Warm append | 512 MB | 2,027 | 300 | Fail |
| Warm append | 1,024 MB | 1,024 | 300 | Fail |
| Compaction | 512 MB | 2,036 | 2,000 | Fail |

Load (about 1,540 ms cold at 512 MB) and encode (about 1,050 ms) dominate. Rule check passed 20 of 20.

## Append log (second design)

One partition per household holds `DOC#`, `UPD#`, `SNAP#` chunks and the `YR#` ID index. The append validates from the update bytes and the index and never loads the document.

| Check | Size | p50 / p95 ms | Target ms | Result |
|---|---|---|---|---|
| Cold append, 20 runs | 512 MB | 735 / 767 | 1,500 | Pass |
| Warm append, 50 runs | 512 MB | 34 / 142 | 300 | Pass |
| Rule check | 512 MB | 12 of 12 cases | all correct | Pass |
| Compaction, 10 runs | 512 MB | 2,087 / 3,324 | 2,000 | Fail |
| Compaction, 10 runs | 1,769 MB | 632 / 1,009 | 2,000 | Pass |

- Compaction memory: 207 MB at 512 MB, 285 MB at 1,769 MB.
- Five parallel appends gave contiguous seqs with 3 retries in total.
- The seed index for 2,000 events is 10,379 range items (5.2 per event). A rename adds 3.
- Client load of one snapshot chunk and 201 tail updates: about 110 ms on a laptop, about 1,050 ms on a CPU as slow as a 512 MB Lambda. No real phone was measured.
- Not implemented: the index rebuild and `ttl` on replaced ranges at compaction. The compaction times do not include them.
- Not built: a 4,000-event document. The limit is an estimate.
- Cost: about 30,000 DynamoDB write units and 450 invocations.
