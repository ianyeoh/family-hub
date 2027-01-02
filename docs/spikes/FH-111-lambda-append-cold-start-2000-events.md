# FH-111 Lambda append and compaction with a 2,000-event calendar

Spike #33. Run 31 Dec 2026, us-east-1, Lambda `nodejs26.x` `arm64`, Yjs 13.6.33. Fixture: 2,000 events, 995,187 B of state, 226,282 B gzipped. Stacks `FamilyHub-Dev-Spike33-Append` (whole-document append) and `FamilyHub-Dev-Spike33b-AppendLog` (append log). The decision is in `docs/adr/0017-document-append-log.md`.

Issue: #33. Code branch: `spike/fh-33` (pushed to `origin`, folder `spikes/fh-33`, no pull request, not merged to `main`). The issue text names `spike/fh-111-lambda-append` and the stack `FamilyHub-Dev-SpikeAppend`; the run used the branch and stack ids above, and that difference is accepted.

## Setup

- Region us-east-1, account 072583796945, Lambda `nodejs26.x` `arm64`, no VPC, Yjs 13.6.33, fixture `calendar-2000-yjs.b64` from #30.
- Whole-document stack: one Lambda and its role (log actions on its own log group only), a log group with 30 days retention. No function URL. The fixture is bundled into the function.
- Append-log stack: one on-demand DynamoDB table, one Lambda, one role (DynamoDB actions on that one table only), a log group with 30 days retention. Tags project=family-hub, stage=dev, spike=33b.
- Both stacks passed `cdk diff` and the Palisade check before deploy. Code for both is in `spikes/fh-33` on `spike/fh-33`.
- The Lambda was invoked directly with the Admin profile. Cold starts: `FORCE_COLD` changed before each run, 20 runs. Percentiles use the nearest rank.
- Memory changed with `aws lambda update-function-configuration --memory-size`, so the whole-document template says 512 MB while the 1,024 MB run used the same function.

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

Per phase of the whole-document append (ms, p50 / p95 / max):

| Phase | 512 MB cold | 512 MB warm | 1,024 MB cold | 1,024 MB warm |
|---|---|---|---|---|
| decode | 0.43 / 0.47 / 0.52 | 0.42 / 1.21 / 30.75 | 0.43 / 0.52 / 0.59 | 0.39 / 1.28 / 1.35 |
| load | 1541.71 / 1620.64 / 1633.6 | 857.01 / 1110.53 / 1257.08 | 856.81 / 907.56 / 928.54 | 332.17 / 547.87 / 582.96 |
| apply | 2.58 / 56.34 / 73.14 | 0.48 / 19.13 / 50.75 | 2.65 / 33.15 / 33.45 | 0.44 / 12.69 / 58.49 |
| rule check | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| encode | 1046.42 / 1122.89 / 1161.2 | 659.51 / 1036.56 / 1140.75 | 561.23 / 654.9 / 658 | 273.05 / 459.48 / 538.93 |

- Cold `Init Duration` (p50 / p95 / max): 512 MB 182.58 / 190.44 / 191.38; 1,024 MB 173.43 / 192.37 / 193.76. Cold `Duration`: 512 MB 2701.49 / 2844.16 / 2847.24; 1,024 MB 1477.78 / 1537.69 / 1563.01.
- Cold start total (p50 / p95 / max): 512 MB 2876.25 / 3020.67 / 3029.85; 1,024 MB 1650.75 / 1730.06 / 1739.49. Warm `Duration`: 512 MB 1612.92 / 2026.7 / 2437.11; 1,024 MB 650.63 / 1024.1 / 1116.16.
- Max Memory Used: warm append 202 MB at 512 MB and 256 MB at 1,024 MB; compaction 212 MB (limit 358 MB).
- Rule check: 10 of 10 rejected and 10 of 10 accepted. The check is a flag set by an `afterTransaction` listener on `meta`, so its time is near zero by design.
- Bundle: `dist/index.mjs` 1,397,305 B (esbuild, minified, fixture embedded as base64, Yjs bundled).
- Encoded state after one rename 995,196 B. The DynamoDB item limit is 400 KB (409,600 B), so the state is 2.4 times the limit and cannot be one item. Compaction changed nothing (995,187 B to 995,187 B).
- Cost: 170 measurement invocations and 1 smoke call, about 155 GB-s (93.1 GB-s at 512 MB, 61.7 GB-s at 1,024 MB), inside the Lambda free tier.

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
- Client load of one snapshot chunk and 200 tail updates: about 110 ms on a laptop, about 1,050 ms on a CPU as slow as a 512 MB Lambda. No real phone was measured.
- Not implemented: the index rebuild and `ttl` on replaced ranges at compaction. The compaction times do not include them.
- Not built: a 4,000-event document. The limit is an estimate.
- Cost: about 30,000 DynamoDB write units and 450 invocations.

Per phase of the append log at 512 MB (ms, p50 / p95 / max):

| Phase | Cold (20 runs) | Warm (50 runs) |
|---|---|---|
| Read plus validate | 302.75 / 326.47 / 329.39 | 8.76 / 55.48 / 175.09 |
| Transaction | 39.69 / 57.28 / 251.42 | 20.49 / 38.12 / 58.09 |
| Handler total | 351.1 / 385.35 / 541.36 | 30.23 / 113.59 / 193.53 |
| `Duration` | not recorded | 33.74 / 142.09 / 195.15 |

- Cold `Init Duration` 363.23 / 373.86 / 379.83 ms. Cold total (`Init Duration` plus `Duration`) 735.29 / 766.99 / 903.05 ms. Warm Max Memory Used 119 MB.
- Decode, apply, rule check and encode are not separate phases here, because the append never loads the document.
- Bundle size of the append-log function: not recorded.
- Sizes: the snapshot is 226,282 B gzipped (55% of the 409,600 B item limit) and 995,187 B raw. Snapshot chunks are at most 300,000 B. The largest item written in the compaction runs was 229,441 B. State after compaction 997,323 B raw. A rename update is 58 B. The largest allowed update is 256 KB.
- Compaction phases (p50 / p95 / max): at 512 MB load 1006.7 / 1359.8 / 1359.8, encode 214.1 / 457.1 / 457.1, write 780.2 / 1501.7 / 1501.7; at 1,769 MB load 231.6 / 387.5 / 387.5, encode 59.5 / 136.3 / 136.3, write 352.6 / 500.5 / 500.5.
- Client load of 2,000 events and 200 tail updates: read snapshot 23.65 / 62.94 ms and read tail 20.52 / 56.42 ms in a warm Lambda. Apply on the laptop 68.3 / 96.4 ms, in a 512 MB Lambda 966.49 / 1162.16 ms, in a 1,769 MB Lambda 189.0 / 279.4 ms.
- The first compaction version (redundant re-encode, 200 serial `ttl` updates) gave p95 4,683 ms and 233 MB at 512 MB. It was removed and measured again.
- Cost: about 30,000 DynamoDB write units and 450 invocations. The whole-document run costs about 155 GB-s (above). The cost in USD is not recorded beyond "well under 0.1 USD" for the append-log run.

## Decision

- #51 (document append API): the append log, not the whole-document design. 512 MB, no warm-up. It validates from the update bytes and the `YR#` index and never loads the document.
- #52 (snapshots and compaction): compaction is its own job on the `worker` at 1,769 MB (p95 1,009 ms). At 512 MB it fails (p95 3,324 ms). Snapshots are DynamoDB `SNAP#` chunks. A household calendar holds at most 4,000 events. This is an estimate scaled from 2,000 events; a 4,000-event document was not built.
- `docs` Lambda sizing (#34, #46): the append Lambda is sized at 512 MB. Provisioned concurrency was not used and is not needed for the append.
- The rule that an event ends after it starts moves out of the append path to the projector (#185).

## Teardown

- `FamilyHub-Dev-Spike33-Append` and `FamilyHub-Dev-Spike33b-AppendLog` are `DELETE_COMPLETE` in `aws cloudformation list-stacks`. `describe-stacks` for each answers that the stack does not exist.
- Checked again on 2 Jan 2027 with read-only calls: no Lambda, log group, DynamoDB table or IAM role with spike names remains, and no resource carries the tag spike=33 or spike=33b.
- Two objects of the whole-document run and eight of the append-log run were left in the shared CDK bootstrap bucket. They are listed in the build records. The bucket was not listed again on 2 Jan 2027.
