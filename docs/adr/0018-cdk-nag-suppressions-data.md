# 0018. cdk-nag suppression for the data stack

Status: proposed
Date: 2026-12-31
Decided by: the repository owner

## Context

The data stack holds the `documents` and `exports` buckets. Both are private, encrypted, TLS-only and retained. The `AwsSolutions` pack raises `AwsSolutions-S1` on each, because no bucket receives server access logs. Issue #34 raised this.

## Options

| Option | For | Against |
|---|---|---|
| Suppress `AwsSolutions-S1` on both buckets with a reason | No extra resource. Matches ADR 0002 | No server access log for the two buckets |
| Add a logging bucket | Rule passes | One more bucket to retain, secure and expire for a single-household app |

## Decision

Suppress `AwsSolutions-S1` on `documents` and `exports`. The reason in the code points to this record.

## Consequences

Object access is not logged at the bucket. Account-level CloudTrail still records management events. Revisit this record when a logging bucket exists.
