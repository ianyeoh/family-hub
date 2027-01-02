# 0031. MCP transport and server-side edit path

Status: proposed
Date: 2027-01-02
Decided by: pending

## Context

The MCP server runs inside the api Lambda and acts for a member. A new event or list item needs no document state. A field edit needs the origin ID of the value it replaces, so the server loads the document (snapshot plus tail) and encodes the diff. Raised in #302. Measurements are in `docs/spikes/mcp-authoring.md`. They were made on a laptop, because the deploy of the spike handler is a step only the owner takes. The figures marked `needs deploy` there are open, and this ADR says which decision each one can change.

## Options

| Option | For | Against |
|---|---|---|
| SDK `@modelcontextprotocol/sdk`, stateless Streamable HTTP | Protocol upkeep by the library, used by the first test | Adds 355,018 B and about 50 ms of import time locally. Thresholds are 400 KB and 100 ms |
| Hand-written JSON-RPC handler | Adds 2,262 B and no measurable import time | The protocol upkeep is ours. No batch, no version negotiation |
| Edit by loading the document on each call | One code path, no state in the Lambda | Laptop warm p95 98 to 192 ms, about 0.9 to 1.7 s estimated at 512 MB |
| Edit with a warm-instance cache keyed by `docId` and `seq` | Laptop p95 0.10 ms after a first load of 100 to 125 ms | Holds a decoded document in memory. Cold calls and new instances still load |
| Per-event edit path through the ID index | Reads only the changed fields | Not built, not measured |
| Smaller calendar document | Shrinks the load | Changes the document model |
| Search index | Bounds the search time | Not built, not measured |
| Raise the memory size | No code | Not measured |

## Decision

- Transport: keep the SDK. Locally it adds 355,018 B (threshold 400 KB) and about 50 ms at p50 (threshold 100 ms). The hand-written handler is built and checked against the same 7 tools and is the replacement if the Lambda run shows more than 100 ms or 400 KB added.
- Edit path: `authorEditUpdate(docState, edit)` in `packages/core` loads the snapshot and tail, applies the edit and returns the diff. The tools #320 and #321 use it with the warm cache keyed by `docId` and `seq`, catching up from the tail. If the Lambda p95 of an edit misses 800 ms warm or 2,500 ms cold with the cache, the next step is the per-event path through the ID index, then the memory size.
- Search: #318 reads the event projection partition with a filter on title and date range. It is 0.64 ms in memory for 4,000 events. The table read is not measured. If it misses 250 ms warm at p95, #318 adds a search index.
- Latency targets for #330 stay as in #302 until the Lambda run.

## Consequences

- #311, #320 and #321 can start on the transport and the edit function. The choices that the Lambda run can still change are the transport (on the 100 ms and 400 KB thresholds), the cache (on the edit p95) and the search approach (on the table p95).
- The SDK adds a dependency for the api Lambda. The version is pinned exactly, as `docs/steering/dependencies.md` requires.
- `authorEditUpdate` checks no permission. The caller runs the result through `checkDocumentChange` before it appends it. Yjs changes the client id when the state already holds updates from the same `clientId` and logs a warning. The update stays valid. #320 and #321 pass a fresh `clientId` per call if they need a stable id or a quiet log.
- The cache holds one decoded document per list and one for the calendar, about the size of the snapshot in memory. A new Lambda instance pays the first load.
- The spike branch `spike/mcp-authoring` and its dev stack are removed after the Lambda run. Only `authorEditUpdate` and the docs are merged.
- Revisit this ADR with the Lambda figures and set it to accepted or supersede it.
