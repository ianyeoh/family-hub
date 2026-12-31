# 0005. Run the API on Lambda with Hono behind an HTTP API

Status: accepted
Date: 2026-12-30
Decided by: the repository owner

## Context

The API needs no idle cost and no servers to patch. Sizing: one household at about 300,000 requests a month. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| Lambda (arm64, Hono) and API Gateway HTTP API | About $0.30 a month for one household. Throttling, access logs | Cold starts of 200 to 500 ms. 30-second limit |
| Lambda function URL behind CloudFront | No per-request API fee | No built-in throttling. Open to denial of wallet |
| ECS on Fargate | Plain long-running server | About $13 to $25 a month idle. Patching |

## Decision

Hono on arm64 Lambda behind an API Gateway HTTP API. Webhook, sync workers and scheduled jobs are separate Lambdas. No Lambda runs in a VPC.

## Consequences

Long sync work goes to queue workers. The api Lambda verifies tokens itself. App Runner is closed to new customers.
