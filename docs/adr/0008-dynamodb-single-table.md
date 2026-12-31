# 0008. Store data in one DynamoDB table

Status: accepted
Date: 2026-12-30
Decided by: the repository owner

## Context

Data is small and keyed by household. A VPC would add a NAT gateway at about $33 a month. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| DynamoDB on-demand, single table | About $0.30 a month for one household. No VPC, no idle charge | No SQL, joins or row-level security |
| Aurora Serverless v2 (PostgreSQL) | SQL and row-level security | About $45 to $80 a month. 15-second resume when paused. Needs a VPC |
| RDS for PostgreSQL | Familiar, `pg_dump` export | Patching, single-zone restarts, VPC and connection pooling |

## Decision

One on-demand DynamoDB table behind a typed data layer in `packages/db`. Every key starts with the household id. The nightly export and the daily document copy go to S3. Document snapshots are DynamoDB items (ADR 0017).

## Consequences

Household isolation is application code, covered by cross-household tests. Access patterns are fixed up front and are costly to change.
