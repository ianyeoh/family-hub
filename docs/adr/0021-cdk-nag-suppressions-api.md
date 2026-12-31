# 0021. cdk-nag suppression for the api stack

Status: proposed
Date: 2026-12-31
Decided by: the repository owner

## Context

The api function reads and writes documents in the documents bucket. S3 object actions apply to object ARNs, which end in `/*`. cdk-nag reports `AwsSolutions-IAM5` for any resource with a wildcard. Issue #37 raised it.

## Options

| Option | For | Against |
|---|---|---|
| Suppress `AwsSolutions-IAM5` for the object ARN with a reason | The policy names three object actions on one bucket | One wildcard resource stays |
| Remove object access from the api function | No wildcard | The api cannot serve documents or avatars |
| Per-prefix object ARNs | Narrower | The prefixes are not fixed yet and change per issue |

## Decision

Suppress `AwsSolutions-IAM5` where the resource ends in `/*`, scoped to the stack, with its reason in the code. No IAM action has a wildcard. The DynamoDB statement names the table and its two indexes, with no `index/*`.

## Consequences

The api role can read, write and delete any object in the documents bucket and nothing else. Narrow the resource to key prefixes when the document and avatar issues fix them.
