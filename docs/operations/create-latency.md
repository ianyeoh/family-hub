# Document create latency

A create refuses an existing id (#254). It first did so by loading the caller's household document; it now does so with an `ENT#` marker item per created id. This page records how the cost is measured, the laptop figures, the deployed run, and the marker switch. Decision rule and design: [ADR 0017](../adr/0017-document-append-log.md).

## Status

| Measurement | State |
|---|---|
| DynamoDB Local, 500 and 2,000 events | Done, below |
| 512 MB Lambda, warm, 500 and 2,000 events | Measured through the deployed API in the dev account on 2 January 2027 (below; source: the #256 measurement run, CloudWatch `REPORT` lines of `family-hub-dev-api`, posted as a comment on #256); the harness Lambda is not run |
| 512 MB Lambda, cold, 500 and 2,000 events | Not run |

Warm p95 on Lambda was over 300 ms at both sizes, so production writes markers instead of loading the document. The API route and the projector repair pass `existence: 'marker'`. The marker design is not re-measured on Lambda.

## Harness

`packages/db/test/measure-create-latency.integration.test.ts` seeds a calendar of N events, compacts it to one snapshot, and times a create in each design:

- `load`: the checked append that loads the document (the design before the switch).
- `marker`: the production path: the checked append that writes a conditional `ENT#` marker item per created id and loads nothing.
- plain append: an append that creates nothing, as the floor.

Each case runs 3 warm-up appends, then 30 timed ones. `FH_MEASURE_SAMPLES` changes the 30. The test is skipped unless `FH_MEASURE_CREATE=1`, so CI never runs it.

```sh
docker run -d -p 127.0.0.1:8000:8000 amazon/dynamodb-local
FH_MEASURE_CREATE=1 pnpm vitest run --project integration packages/db/test/measure-create-latency.integration.test.ts
```

## Laptop figures

DynamoDB Local in Docker, x86_64, 16 cores, Node 26, 2 January 2027. Times are milliseconds per create. The document is one snapshot with an empty update tail.

| Events | Design | p50 | p95 |
|---|---|---|---|
| 500 | load | 36 | 45 |
| 500 | marker | 10 | 12 |
| 500 | plain append | 6 | 7 |
| 2,000 | load | 117 | 144 |
| 2,000 | marker | 11 | 13 |
| 2,000 | plain append | 6 | 10 |

The load grows with document size. The marker cost does not. A laptop has no network hop to DynamoDB and a faster CPU than a 512 MB Lambda, so these figures are a floor for the Lambda run, not a forecast of it. ADR 0017 expects the load to be near 1 s warm on a 512 MB Lambda at 2,000 events.

## Dev account run (2 January 2027)

Measured through `POST /api/docs/cal/updates` on the deployed `api` Lambda (512 MB), warm, from CloudWatch `REPORT` lines, on 2 January 2027 between 14:55 and 15:40 UTC in the dev account. Source: the #256 measurement run (the comment posted on #256 carries the same figures). The calendar was a snapshot plus a tail of up to 200 updates, not a fully compacted document.

| Events | Warm p95 | Target |
|---|---|---|
| 500 | 525 ms | 300 ms |
| 2,000 | 1,146 ms | 300 ms |

Both are over the target, so production switched to markers (ADR 0017). The switch needs the backfill in "Markers in production". A burst of 70 parallel creates on a 2,000-event calendar gave 62 Lambda timeouts before the retry budget (5 seconds in `appendCheckedUpdate`) existed.

## Lambda run (marker design, not re-measured)

Run this after the next dev deploy is signed off. It changes no infrastructure.

1. Use the `api` Lambda at 512 MB, the size in `infra/`. Do not raise the memory for the run.
2. Build a calendar document of 500 events in a scratch household, then compact it. Repeat for 2,000 events. Use the dev table only; never a household that holds real data.
3. Warm: send 3 creates to discard, then 30 creates in a row with one client, each with a fresh event id. Read the duration of each invocation from the `REPORT` line in CloudWatch Logs (`Duration`).
4. Cold: force a fresh execution environment before each sample (update the function configuration with a changed environment variable), send one create, and read `Init Duration` plus `Duration` from the `REPORT` line. Take at least 10 samples.
5. Record p50 and p95 for warm and cold at each size in the table below, with the date and the commit deployed.
6. If the warm p95 at 2,000 events is over 300 ms with markers, record it in ADR 0017 and open an issue.

| Events | Warm p50 | Warm p95 | Cold p50 | Cold p95 |
|---|---|---|---|---|
| 500 | open | open | open | open |
| 2,000 | open | open | open | open |

## Markers in production

`appendCheckedUpdate` takes `existence: 'load' | 'marker'`, and `load` is the default. The API route and the projector repair pass `marker`. The load stays for the harness and the design tests.

- Markers exist only for ids created through the marker path. Before the switch, run `apps/api/scripts/backfill-entity-markers.ts` to write an `ENT#<docId>#<id>` marker for every event and list item already in each household document, including deleted ones, or a create over an old id is no longer refused. The order and the checks are in `docs/operations/backfill-entity-markers.md`.
- The marker items carry no `ttl` and are never compacted away, so a deleted id stays refused.
