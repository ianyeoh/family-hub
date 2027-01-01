# 0025. cdk-nag suppression for the alarm topic

Status: proposed
Date: 2026-12-31
Decided by: the repository owner

## Context

The alarm topic receives alarm notifications from CloudWatch and sends them to one email address. cdk-nag reports `AwsSolutions-SNS3` for a topic whose policy does not deny publishing over an unencrypted connection. CDK adds that Deny with `enforceSSL: true`, and the Deny has `Principal: "*"`.

The account scan flags a topic that is open to any principal (`palisade.udd.sns.topic.world_accessible`). Its automatic mitigation may change a topic in a personal account without a ticket. The scan rules are not public, so a Deny with `Principal: "*"` cannot be shown to pass.

The only publisher is `cloudwatch.amazonaws.com`. CloudWatch publishes over HTTPS, so the Deny would never apply to it.

## Options

| Option | For | Against |
|---|---|---|
| Keep `enforceSSL` and the Deny | Satisfies `AwsSolutions-SNS3` | A `*` principal in the policy can trip the scan and be mitigated |
| Drop `enforceSSL` and suppress `AwsSolutions-SNS3` | The policy holds one Allow for CloudWatch and no `*` principal | No explicit transport Deny |

## Decision

Drop `enforceSSL` on the alarm topic and suppress `AwsSolutions-SNS3` on the topic only, with its reason in the code. The one Allow names `cloudwatch.amazonaws.com`, requires `aws:SourceAccount` to be this account, and requires `aws:SourceArn` to match `arn:aws:cloudwatch:<region>:<account>:alarm:family-hub-<stage>-*`. A test asserts that no statement has a `*` principal and that no other account appears.

## Consequences

Nothing but CloudWatch alarms of this stage can publish, and the AWS SDK and CloudWatch use HTTPS only. Revisit if a second publisher is added or the scan rules confirm that a Deny passes.
