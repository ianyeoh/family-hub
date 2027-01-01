# 0027. Calendar credentials live in SSM Parameter Store

Status: proposed
Date: 2027-01-01
Decided by: the repository owner

## Context

A calendar connection needs a secret: an OAuth refresh token or an app-specific password. The secret must be encrypted at rest and kept out of DynamoDB, logs and the web app. It must cost close to nothing for a household-sized deployment (ADR 0007, TECH-OPTIONS D3.3).

## Options

| Option | For | Against |
|---|---|---|
| SSM Parameter Store SecureString, one per connection | No per-secret fee on the Standard tier. Encrypted with the AWS-managed key. IAM scopes access to one path prefix | 4 KB value limit. Standard tier API throughput is limited |
| Secrets Manager | Built-in rotation | US$0.40 per secret per month |
| Encrypted DynamoDB items | One store for all data | Needs a key we manage and code that handles it. A table read exposes ciphertext next to household data |

## Decision

Store one SecureString per connection at `/family-hub/dev/connections/<hhId>/<connectionId>/credential`, encrypted with the AWS-managed key `aws/ssm`. Secrets Manager is not used. The `api` Lambda role gets `ssm:GetParameter`, `ssm:PutParameter` and `ssm:DeleteParameter` on `parameter/family-hub/dev/connections/*` only.

## Consequences

Each connection costs nothing to store. Removing a connection deletes its parameter. Move to encrypted DynamoDB items if households exceed a few hundred, because Standard tier throughput and the parameter count per account then matter.
