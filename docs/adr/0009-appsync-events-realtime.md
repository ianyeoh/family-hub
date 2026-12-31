# 0009. Push live updates over AppSync Events

Status: accepted
Date: 2026-12-30
Decided by: the repository owner

## Context

Devices need live list and calendar changes without polling. A 5-second poll costs about $2.60 a month per household. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| AppSync Events, one channel per household | About $0.03 a month for one household. No connection table | Newer, fewer examples. Device-token auth needs a Lambda authorizer |
| API Gateway WebSocket with Lambda and DynamoDB | Best documented. Lambda authorizer on connect | Own connection table and fan-out. 2-hour connection limit |
| Polling over the HTTP API | No moving parts | Cost and lag grow with devices |

## Decision

AppSync Events with one channel per household, carrying shared-document updates. API Gateway WebSocket is the fallback. Polling every few minutes covers missed messages.

## Consequences

Spike #32 confirmed device-token authorization and CDK support (L2 `EventApi`). A cross-household subscribe test runs in CI. The tablet needs a heartbeat and a last-updated indicator. The fallback isn't needed.

Findings that shape the build:

- A channel segment can't contain `_`. `hh_<ULID>` returns `Invalid Channel Format`, so channels use `hh-<ULID>` and the authorizer maps the household id.
- The publish limit is 240 KB per event string (240 KB accepted, 241 KB refused). A refused publish returns HTTP 200 with the reason in `failed`, so a publisher reads `failed`.
- Revoking a token refuses new connections after about 56 seconds (authorizer cache 60 seconds). A socket opened earlier keeps receiving, still after 70 seconds (#186).
- Delivery in `us-east-1` for 3 subscribers: p95 152 ms over 600 receipts. From a laptop in `ap-northeast-1` the same run gave p95 604 ms, because the publish call alone takes about 490 ms there.
- Keep-alive frames arrive every 60 seconds, and the connection timeout is 300,000 ms. Real devices, a real network cut and sleeping tablets weren't tested (#187).
