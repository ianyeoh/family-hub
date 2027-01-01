# 0021. cdk-nag suppressions for the api and web stacks

Status: proposed
Date: 2026-12-31
Decided by: the repository owner

## Context

The api function reads and writes documents in the documents bucket. S3 object actions apply to object ARNs, which end in `/*`. cdk-nag reports `AwsSolutions-IAM5` for any resource with a wildcard. Issue #37 raised it.

The web stack writes `config.json` with `BucketDeployment`. CDK creates one shared Lambda and role for it. The role uses the managed policy `AWSLambdaBasicExecutionRole`, wildcard S3 actions (`s3:GetObject*`, `s3:DeleteObject*`, `s3:Abort*`, `s3:List*`) on the web bucket and the CDK assets bucket, and a runtime that CDK sets. cdk-nag reports `AwsSolutions-IAM4`, `AwsSolutions-IAM5` and `AwsSolutions-L1` for it.

The same deployment role holds `cloudfront:GetInvalidation` and `cloudfront:CreateInvalidation` on `*`. `BucketDeployment` grants both when given a distribution and does not accept a narrower resource, so the wildcard stays. The statements allow only invalidations, which cannot read or change content.

## Options

| Option | For | Against |
|---|---|---|
| Suppress `AwsSolutions-IAM5` for the object ARN with a reason | The policy names three object actions on one bucket | One wildcard resource stays |
| Remove object access from the api function | No wildcard | The api cannot serve documents or avatars |
| Per-prefix object ARNs | Narrower | The prefixes are not fixed yet and change per issue |
| Write `config.json` with a custom role limited to `s3:PutObject` on that key | No wildcard action | An untested role can fail a deploy halfway, and CDK upgrades can add needed actions |

## Decision

Suppress `AwsSolutions-IAM5` where the resource ends in `/*`, scoped to the stack, with its reason in the code. No IAM action has a wildcard. The DynamoDB statement names the table and its two indexes, with no `index/*`. For the web stack, suppress `AwsSolutions-IAM4`, `AwsSolutions-IAM5` and `AwsSolutions-L1` on the bucket deployment and its shared handler only, with `prune: false` so the app files are never deleted.

## Consequences

The api role can read, write and delete any object in the documents bucket and nothing else. Narrow the resource to key prefixes when the document and avatar issues fix them. The deployment role can delete objects in the web bucket. Revisit with a custom role once the deploy path is exercised.

## Cognito actions of the api role

Invite accounts (issue #148) need four Cognito actions in the api role: `cognito-idp:AdminCreateUser` and `cognito-idp:AdminSetUserPassword` (`join`), `cognito-idp:AdminGetUser` (revoke, `accept` step 7 and the cleanup of #197) and `cognito-idp:AdminDeleteUser` (a lost claim, revoke, an orphan login at `accept`).

The statement names the four actions and one resource, the user pool ARN from the auth stack. It holds no wildcard, so it needs no suppression. `ListUsers` is not granted: every lookup is `AdminGetUser` on a stored or verified username. `AdminUserGlobalSignOut` is not part of this change (#149). The api function timeout stays at 10 seconds, under the 5 minutes the pending-claim cleanup relies on.

## Daily snapshot copies (issue #79)

The worker writes one gzip copy of each document snapshot per day to `<household id>/docs/<document id>/daily/<yyyy-MM-dd>.bin` and tags it `retention=daily`. Its role holds `s3:PutObject` and `s3:PutObjectTagging` on `<bucket ARN>/*/docs/*/daily/*` and nothing else on S3. The resource has wildcards in the middle of the ARN, so `AwsSolutions-IAM5` is suppressed on the worker role with the reason in the code. A bucket lifecycle rule expires objects tagged `retention=daily` after 30 days.

The worker signs the S3 request with SigV4 through `@smithy/signature-v4`, as the realtime publisher does for AppSync, so no S3 client dependency is added.

The `daily-snapshots` function scans the table and sends messages to the jobs queue. Its role holds `dynamodb:Scan` on the table ARN and `sqs:SendMessage` on the jobs queue ARN, with no wildcard.
