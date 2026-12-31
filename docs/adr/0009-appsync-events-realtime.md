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

A spike confirms device-token authorization and CDK support. A cross-household subscribe test runs in CI. The tablet needs a heartbeat and a last-updated indicator.
