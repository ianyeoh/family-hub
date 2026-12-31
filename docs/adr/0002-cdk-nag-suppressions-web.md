# 0002. cdk-nag suppressions for the web stack

Status: proposed
Date: 2026-12-30
Decided by: the repository owner

## Context

The web stack serves the app from CloudFront on its default domain, without a custom domain, a WAF or a logging bucket. Five cdk-nag rules in `AwsSolutions` cannot pass in that setup. Issue #17 raised this. Issue #26 appends its own findings to this record.

## Options

| Option | For | Against |
|---|---|---|
| Suppress the five rules with a reason | Stack deploys on the cheapest setup | Gaps stay until revisited |
| Add WAF, a logging bucket and a custom domain now | All rules pass | WAF bills by the hour, domain is undecided, scope grows |

## Decision

Suppress these rules on the web stack, each with its reason in the code.

| Rule | Why suppressed | Revisit when |
|---|---|---|
| `AwsSolutions-CFR1` | No geo restriction: household members travel | A threat from specific countries is seen |
| `AwsSolutions-CFR2` | No WAF: it bills by the hour | The app has public write endpoints or traffic that justifies the cost |
| `AwsSolutions-CFR3` | No access logs: there is no logging bucket | A logging bucket exists |
| `AwsSolutions-CFR4` | The default CloudFront certificate allows TLS 1.0 and `minimumProtocolVersion` has no effect on it | A custom domain and certificate exist |
| `AwsSolutions-S1` | No server access logs on the web bucket: there is no logging bucket | A logging bucket exists |

## Consequences

The bucket is private and reached only through CloudFront, so S1 adds little. Viewers on the default domain may negotiate TLS older than 1.2 until a custom domain is added. Revisit this record when a domain is chosen.
