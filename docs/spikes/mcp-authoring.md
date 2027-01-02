# MCP authoring: server-side edits and transport

Spike #302. Run 2 Jan 2027 on a laptop (16 vCPU Xeon 8259CL, Node 26.15, Yjs 13.6.33, SDK `@modelcontextprotocol/sdk` 1.32.3). Nothing was deployed. Every figure below is a local measurement unless a row says `needs deploy`. The decision is in `docs/adr/0030-mcp-transport-and-edit-path.md`.

Issue: #302. Code branch: `spike/mcp-authoring` (folder `spikes/mcp-authoring`, not merged). `authorEditUpdate` is on `feat/fh-302` and is the only production code.

## What is not measured yet

| Item | Status |
|---|---|
| p50, p95, p99 per case at 512 MB and 1,024 MB on Lambda, cold and warm | needs deploy |
| Search over 4,000 events on a real table | needs deploy |
| Init duration and bundle of the three handlers on Lambda | needs deploy |
| Parallel-4 cold start count | needs deploy |
| Account Lambda concurrency limit (`aws lambda get-account-settings`) | needs deploy (the dev profile of the sandbox is not allowed the call) |
| ADR status `accepted` | needs approval |

The stack, the seed script and the runner for these are in `spikes/mcp-authoring` and are listed at the end.

## Fixtures

- Calendar document: 2,000 events. Snapshot 1,352,068 B. Tail: 200 title edits, 24,498 B. Built through `createSharedDocument`.
- List document: 200 items.
- Projection: 4,000 events (`id`, `title`, `startUtc`), in memory.
- The harness of #33 (`spikes/fh-33`) is not on this branch. The fixtures are rebuilt with the core document model, so they are larger than the 995,187 B of #33 (more fields per event).

## Authoring on the laptop

`authorEditUpdate(docState, edit)` opens the snapshot, applies the tail, applies the edit and returns the update that the edit produced. Every call loads the document again ("load" rows). "Cache" rows keep the decoded document per `docId` and apply only tail updates newer than the cached `seq`.

Warm, 200 calls in one process, first call dropped (ms):

| Case | Load p50 | Load p95 | Load p99 | Cache p95 |
|---|---|---|---|---|
| Create event | 0.29 | 0.48 | 0.59 | 0.67 |
| Edit title | 61.53 | 97.56 | 116.91 | 0.08 |
| Move event | 114.85 | 163.71 | 208.84 | 0.10 |
| Delete event | 126.63 | 191.70 | 218.06 | 0.05 |
| Add list item | 0.41 | 0.60 | 1.80 | 0.49 |
| Check list item | 4.84 | 7.09 | 8.42 | 0.06 |
| Search 4,000 events (in memory) | 0.56 | 0.64 | 1.02 | 0.53 |

- The first call with the cache loads the document: 100 to 125 ms for the calendar cases.
- Create event and add list item need no document state, so they do not load.

Cold, 60 fresh processes per case, the case call only, the fixture file read excluded (ms):

| Case | p50 | p95 | p99 |
|---|---|---|---|
| Create event | 10.33 | 17.22 | 25.24 |
| Edit title | 260.26 | 581.33 | 725.50 |
| Move event | 153.60 | 280.52 | 384.02 |
| Delete event | 120.84 | 147.36 | 161.87 |
| Add list item | 8.39 | 12.43 | 14.16 |
| Check list item | 24.33 | 32.66 | 43.03 |
| Search 4,000 events (in memory) | 1.60 | 3.67 | 22.55 |

The cold runs shared the machine with other jobs, so their tail is noisy.

Scale to Lambda: #33 measured about 110 ms on a laptop and about 1,050 ms on a CPU as slow as a 512 MB Lambda for a client load of the same size of document, a factor of about 9. Applied to the load rows it puts the edit cases at about 0.9 to 1.7 s at 512 MB. This is an estimate, not a measurement.

Not included in any figure: the DynamoDB read of the snapshot chunk and the tail, and the append.

## Transport bundles

esbuild with the options of `apps/api/scripts/build-lambdas.ts` (minified, `node26`, ESM, `@aws-sdk/*` external). Each handler carries the same 7 tools, core, Yjs and zod. The baseline has zod and no transport, as the api bundle has zod already.

| Handler | Bundle B | Gzip B | Added to baseline B | Import time p50 / p95 ms |
|---|---|---|---|---|
| Baseline, no transport | 645,424 | 129,893 | none | 169.96 / 203.63 |
| SDK, stateless Streamable HTTP, JSON responses | 1,000,442 | 220,858 | 355,018 | 219.33 / 229.02 |
| Hand-written JSON-RPC | 647,686 | 130,739 | 2,262 | 167.97 / 178.29 |

- Import time is 60 fresh `node` processes per handler, time around `import()`. Three full runs gave an SDK increase of 53, 54 and 49 ms at p50 (the table shows the third). A run made while another job was using the machine showed 120 ms and is discarded.
- The hand-written handler covers `initialize`, `ping`, notifications (202), `tools/list`, `tools/call`, 405 for `GET`, and the error codes -32600, -32601 and -32602. `check-transports.ts` runs the same three calls through both transports and both answer the same way.
- The hand-written handler has no session, no SSE, no batch requests and no protocol version negotiation beyond answering with one version.

## Criteria

| # | Criterion | Local result | Lambda |
|---|---|---|---|
| 1 | Create event and list item: warm p95 at most 400 ms, cold p95 at most 1,500 ms | pass: warm 0.48 and 0.60 ms, cold 17.22 and 12.43 ms | needs deploy |
| 2 | Edit event: warm p95 at most 800 ms, cold p95 at most 2,500 ms | pass: load warm 97.56 to 191.70 ms, cold 147.36 to 581.33 ms, cache 0.10 ms | needs deploy. The estimate of 0.9 to 1.7 s at 512 MB puts the warm target at risk |
| 3 | Search over 4,000 events on the real table: warm p95 at most 250 ms | in memory 0.64 ms, no table read | needs deploy |
| 4 | SDK adds at most 100 ms cold init and at most 400 KB | pass: about 50 ms and 355,018 B | needs deploy |
| 5 | A fail names the fix and its measured cost | no local fail. Cache measured: first call 100 to 125 ms, then 0.10 ms p95. Per-event edit path, smaller document, search index, raised memory: not measured | needs deploy |

## Parallel-4 and account limit

Needs deploy. `measure-deployed.ts` starts four calls at once after a forced cold state and counts the `Init Duration` lines.

## Code for the deployed run

Folder `spikes/mcp-authoring` on `spike/mcp-authoring`:

- `lib/spike-stack.ts` and `bin/app.ts`: stack `FamilyHub-Dev-Spike302-McpAuthoring`, one table (on demand) and three arm64 `nodejs26.x` functions (baseline, SDK, hand-written) at 512 MB, log groups of 30 days, tags `project`, `stage`, `spike`. Each role has log write on its own group and `dynamodb:Query` on the table. `cdk synth` passes locally and produces 3 functions.
- `src/seed-table.ts`: writes the 4,000 projection items. `src/table-search.ts`: the table search (`Query` on the household partition with a filter on title and date range).
- `src/measure-deployed.ts`: 60 cold and 200 warm calls per case and memory size, the cache variants, the transport init, parallel-4 and the account settings. Not run, so untested against a real function.
- After the run: destroy the stack and leave the branch unmerged.
