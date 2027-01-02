# Palisade slats

Palisade audits the shared AWS account `072583796945`. This page lists the slats that can touch this project and what the project does about each. Slat names, tags and severities come from the Palisade slat list read on 2026-12-31. Severity "2/3" means 2 for production accounts and 3 for the default. Rows marked inferred are read from the slat name and tag, not from its detail page.

The rules for infra changes are in `docs/steering/aws-cdk.md`, section Palisade.

## Slats

| # | Slat | Tag | Severity | What we do |
|---|---|---|---|---|
| 1 | Cognito User Pool Self-Registration Enabled | `palisade.udd.cognito.userpool.selfregistration_enabled` | 2/3 | Self sign-up stays off. Accounts come from `AdminCreateUser` in the join route. The pre sign-up trigger acts on federated first sign-ins only and is not a sign-up gate (ADR 0032) |
| 2 | Cognito Unauthenticated Role with Admin/Privilege Access | `palisade.udd.cognito.unauth_access_with_privilege_access` | 2/3 | No identity pool |
| 3 | Open Cognito User Pool for ElasticSearch Cluster | `palisade.udd.cognito.pool.open` | 2/3 | No OpenSearch. Not applicable |
| 4 | API Gateway Has No Authorizer | `palisade.udd.apigatewayv2.route.no_auth` | 3 | One Lambda authorizer on `ANY /api/{proxy+}` with an exact public-path list |
| 5 | API Gateway Rest API with detailed logging enabled | `palisade.udd.apigateway.restapi.logging_rest` | 3 | HTTP API only. No `DataTraceEnabled` |
| 6 | API Gateway WebSocket API with detailed logging enabled | `palisade.udd.apigateway.api.logging_websocket` | 3 | Only if the WebSocket fallback is chosen. No `DataTraceEnabled` |
| 7 | Usage of External OpenId (OIDC) Provider | `palisade.udd.iam.openid.provider` | 2/3 | Not applicable until a pipeline exists. No OIDC provider |
| 8 | STS Cross-Boundary Identity Provider | `palisade.udd.iam.openid_provider.sts_cross_boundary` | 2/3 | Not applicable until a pipeline exists. No OIDC provider |
| 9 | Unmanaged IAM User Access Keys Enabled | `palisade.udd.iam.user.not_isengard_managed` | 3 | No IAM user, no access key. Deploys use role credentials |
| 10 | IAM User with Console Login Enabled | `palisade.udd.iam.console.enabled` | 2/3 | No IAM user. Household members are Cognito users |
| 11 | IAM role that allows assumption by external account | `palisade.udd.iam.role.trusts_external` | 2 | Roles trust service principals only |
| 12 | IAM role that allows assumption by Conduit account | `palisade.udd.iam.role.trusts_conduit` | 2/3 | No cross-account trust |
| 13 | IAM Role trusts any Midway authenticated user | `palisade.udd.iam.role.trusts_midway_oidc` | 3 | No Midway trust |
| 14 | Production IAM Role Trusting Non-Production Principal | `palisade.udd.iam.role.non-prod_access_to_prod` | 3 | Production accounts only. Keep the account classified personal (row 40) |
| 15 | Usage of Unapproved SAML Provider | `palisade.udd.iam.saml.provider` | 3 | No SAML provider |
| 16 | Accounts found with world-readable S3 buckets | `palisade.udd.s3.bucket.world_readable` | 2 | `BLOCK_ALL`, no `AnyPrincipal` Allow. Web bucket reached by CloudFront OAC only |
| 17 | Accounts found with world-writable S3 buckets | `palisade.udd.s3.bucket.world_writable` | 3 | Same as row 16 |
| 18 | S3 bucket allows HTTP connections, HTTPS-only required | `palisade.pb2k.s3.bucket.insecure_transport` | 3, opt-in | `enforceSSL: true` on every bucket |
| 19 | Production S3 Bucket Trusting Non-Production Principal | `palisade.udd.s3.bucket.prod_trusting_nonprod_principal` | 3 | Production accounts only. No cross-account bucket policy |
| 20 | CloudFront distribution points to non-existent origin | `palisade.udd.cloudfront.distribution.dangling` | 2 | Delete the distribution before its origin. Order in `teardown.md` |
| 21 | Lambda function with open policy | `palisade.udd.lambda.function.world_accessible` | 2 | No function URL with `NONE`. Permissions carry `sourceArn` |
| 22 | Lambda Function Trusting External Principal | `palisade.udd.lambda.function.trusting_external_principal` | 2/3 | No cross-account permission |
| 23 | Production Lambda Function Trusting Non-Production Principal | `palisade.udd.lambda.function.prod_trusting_nonprod_principal` | 2 | Production accounts only |
| 24 | SNS topic allows world access | `palisade.udd.sns.topic.world_accessible` | 2 | Alarm topic policy allows CloudWatch with `aws:SourceAccount` only |
| 25 | SNS Topic Trusting External Principal | `palisade.udd.sns.topic.trusting_external_principal` | 2/3 | No subscriber in another account |
| 26 | SQS queue that allows world access | `palisade.udd.sqs.queue.world_accessible` | 2 | No queue policy except CDK-generated with a source ARN. `enforceSSL: true` |
| 27 | SQS Queue Trusting External Principal | `palisade.udd.sqs.queue.trusting_external_principal` | 2/3 | No cross-account queue policy |
| 28 | KMS key with open policy | `palisade.udd.kms.key.world_accessible` | 2 | AWS managed keys. A customer key keeps the default policy and rotation |
| 29 | Secrets Manager Secret Publicly Exposed | `palisade.udd.secretsmanager.secret.exposed` | 2/3 | No secret resource policy. Credentials stay in SSM |
| 30 | Production SNS, SQS, KMS, Secrets Manager and ECR Trusting Non-Production Principal | `palisade.udd.<service>.*prod_trusting_nonprod_principal` | 2 or 3 | Production accounts only |
| 31 | Insecure TLS protocol exposed to the internet | Riddler `insecure_tls` | 3 | CloudFront default certificate allows `TLSv1`. Accepted in ADR 0002 until a custom domain exists |
| 32 | Weak TLS cipher suite supported, Missing TLS cipher suite support | Riddler `weak_ciphersuite`, `missing_ciphersuite` | 3 | Same as row 31 |
| 33 | Public endpoint using deprecated SSL | Riddler `deprecated_ssl` | 3 | Same as row 31 |
| 34 | Latest version of TLS | `palisade.slats.ssl.latest_tls` | 3, deprecated | Not running. Load balancers only |
| 35 | Sensitive data logged to CloudTrail | `palisade.slats.pulpmill` | 3, deprecated | No user password in a request parameter. Only a random temporary password |
| 36 | AWS Account with Multiple Opt-in Regions Enabled | `palisade.udd.account.opt_in_regions.multiple` | 3, beta | Deploy to `us-east-1` only. Enable no opt-in region |
| 37 | Managed AWS Account in External Organization, External Account in Isengard-managed Organization | `palisade.udd.isengard_account_in_external_organization`, `palisade.udd.organizations.child_account.external` | 2/3 | Call no `organizations` API |
| 38 | SSO Enabled and Linked with Internal or External Organization, IAM Identity Center with Unapproved Identity Source, AWS Account Linked with CodeCatalyst | not recorded | 2 or 3 | Enable none of them |
| 39 | IAM Root Account Access Keys Enabled, Root Console Login Enabled | `palisade.udd.iam.rootaccount_accesskeys_enabled`, `palisade.udd.iam.rootconsole_enabled` | 2 | Root is never used |
| 40 | Personal Isengard account misclassified as production | `palisade.pb2k.isengard.accounts.misclassified` | 3 | Keep the account classified personal. Rows 14, 19, 23 and 30 depend on it |
| 41 | Palisade Auditor Denied Access due to Service Control Policies | `palisade.udd.organizations.scp.access_denied` | 3 | Add no SCP |

## Auto-mitigation

Slats for world-readable S3, open KMS, SNS, SQS and Lambda policies, a dangling CloudFront origin, an external trust on a role, topic, queue or function, and an IAM user with console login can be changed automatically in personal accounts. What the automation does is not documented on the slat list. Treat every one of these rows as able to alter a resource without asking.

## OIDC

Rows 7 and 8 are not applicable until a pipeline exists. No IAM OIDC provider is created before then. If the owner later asks for a pipeline, review these two tags first.

## Other projects in the account

The pool `rh80-probe-pool` (stack `rh80-probe`) has self sign-up on and can raise row 1 for the account. It is outside this project.

## Palisade findings

Stop, report the tag and the resource, and wait. Do not suppress, exempt or auto-resolve a finding.
