# 0010. Run sync jobs from a scheduler, a queue and workers

Status: proposed
Date: 2026-12-30
Decided by: the repository owner

## Context

Calendar sync needs webhook handling, polling, channel renewal and retries without an always-on server. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| One 5-minute EventBridge Scheduler dispatcher, SQS and worker Lambdas | One schedule, nothing to clean up when a link is removed. Dead-letter queue | Missed pushes show up after up to 5 minutes |
| One schedule per link | Exact timing per link | Schedules to create and delete with each link |
| Always-on worker on Fargate | Simple loops and long jobs | Idle cost and patching |

## Decision

A webhook Lambda enqueues work and returns at once. A 5-minute dispatcher enqueues due polls and renewals. Worker Lambdas take a per-link lease. Reminders run on a separate 1-minute schedule.

## Consequences

About $5 a month at 100 households. Alarms cover queue depth and zero webhook calls while links exist.
