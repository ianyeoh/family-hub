# 0007. Keep secrets in SSM Parameter Store

Status: proposed
Date: 2026-12-30

## Context

Stored secrets are the Google client secret, push keys and one Google refresh token per linked account. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| SSM Parameter Store SecureString, standard tier | No storage fee. Up to 10,000 parameters | No built-in rotation |
| Secrets Manager | Rotation. Larger values | $0.40 per secret a month. About $121 a month at 100 households |
| Encrypted DynamoDB items with one KMS key | About $1 a month at any scale | More code in `packages/connectors` |

## Decision

SecureString parameters hold stage secrets, except the Google client secret, which is in Secrets Manager. They also hold, for now, one parameter per linked account, cached in the Lambda.

## Consequences

The Google client secret is in Secrets Manager, because a Cognito provider cannot resolve `ssm-secure`. Move refresh tokens to encrypted items past a few hundred households.
