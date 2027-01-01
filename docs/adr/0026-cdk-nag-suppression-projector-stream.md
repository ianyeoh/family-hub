# 0026. cdk-nag suppression for the projector stream source

Status: proposed
Date: 2027-01-01
Decided by: the repository owner

## Context

The `projector` function reads the table stream (issue #185, ADR 0017). CDK grants stream polling with `DescribeStream`, `GetRecords` and `GetShardIterator` on the stream ARN and `ListStreams` on `*`, because `ListStreams` accepts no resource. cdk-nag reports `AwsSolutions-IAM5` for `Resource::*`.

## Options

| Option | For | Against |
|---|---|---|
| Suppress `AwsSolutions-IAM5[Resource::*]` on the projector role | The action lists stream names only and reads no item | One wildcard resource stays |
| Drop `ListStreams` with a hand-written event source mapping | No wildcard | Lambda documents `ListStreams` as part of stream polling. A missing action stops the mapping with no test that can prove it before a deploy |

## Decision

Suppress `AwsSolutions-IAM5` with `appliesTo: ['Resource::*']` on the projector role and the audit role (issue #78), which read the same stream. No IAM action has a wildcard. The table statement names four actions and the table ARN with no index.

## Consequences

The projector role can list stream names in the account and region. It can read records only from the table stream. Revisit when AWS scopes `ListStreams` to a resource.
