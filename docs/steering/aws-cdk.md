---
mode: match
globs: ["infra/**"]
description: AWS account rules and CDK safety
---

# AWS and CDK

## Account

- Dev stage: The shared AWS account `072583796945`, profile `<admin-profile>`, region `us-east-1`. The account also holds other projects' stacks.
- Touch only resources named `FamilyHub*` or tagged `project=family-hub`. Never edit or delete anything else, including `CDKToolkit`.
- Do not re-bootstrap. Reuse the existing bootstrap.
- The `Admin` role is for CDK deploy only. Reads are describe and list calls.
- Prod is a separate account, not yet configured. The `prod` stage throws at synth until the repository owner supplies an account id and a cap.

## Stacks

- One CDK app in `infra/`, one stack per concern: budget, data, auth, api, realtime, web.
- Stack names: `FamilyHub-<Stage>-<Name>` with Stage `Dev` or `Prod`. Physical names start `family-hub-<stage>-` only where a name is needed. Otherwise let CDK name it.
- Tags on the app: `project=family-hub`, `stage`, `managed-by=cdk`, `owner=dr-eggbot`, `repo=ianyeoh/family-hub`.
- Stateful stacks (data, auth) are separate from stateless ones.
- Account id is pinned per stage. The deploy script checks `aws sts get-caller-identity` against it and stops on mismatch.
- `FamilyHub-Dev-Budget` is deployed first. Cap is $10 per month, alerts at 50%, 80% and 100%.

## Cost

- Nothing that bills by the hour: no NAT gateway, WAF, Aurora, provisioned capacity.
- Log groups keep 30 days.
- A new AWS service or a change in expected cost needs the repository owner's yes.

## Safety

- Run `cdk diff` and show it to the repository owner before the first deploy of any stack, and before any deploy that replaces or deletes a resource.
- Stateful resources: `RemovalPolicy.RETAIN`, point-in-time recovery, deletion protection. DESTROY only on a throwaway sandbox stack.
- Infra assertion tests cover: budget stack exists, every log group has retention, no NAT gateway, the web bucket blocks public access, no IAM `*` action.
- Run `cdk-nag` 3.x. Register packs with `Validations.of(app).addPlugins(new AwsSolutionsChecks(app))`. Acknowledge a rule with `Validations.of(construct).acknowledge({ id, reason })`. An acknowledgement needs an ADR. An unacknowledged finding fails `cdk synth`.
- Deploys are manual, run by the repository owner from local credentials. No deploy pipeline and no IAM OIDC provider exist until the owner asks for one. No per-PR stacks.
- Teardown is `cdk destroy 'FamilyHub-Dev-*'`. Retained data is listed in `docs/operations/teardown.md`.

## Palisade

Palisade slats for the account are listed in `docs/operations/palisade.md`. A violation is a failed review.

1. Cognito: `selfSignUpEnabled: false`. No pre sign-up trigger as a gate. No identity pool. Accounts come only from `AdminCreateUser` in the `api` Lambda, with grants on the pool ARN. Verify: synth has `AllowAdminCreateUserOnly: true`; `aws cognito-idp describe-user-pool --user-pool-id P --query UserPool.AdminCreateUserConfig.AllowAdminCreateUserOnly` returns `true`.
2. API Gateway: every `AWS::ApiGatewayV2::Route` has an authorizer. No `AuthorizationType: NONE`. Public paths come only from the shared public list, inside the authorizer. Access logs hold no headers and no body. No `DataTraceEnabled`. Verify: grep synth for `AuthorizationType` and `DataTrace`; `aws apigatewayv2 get-routes --api-id A --query "Items[].[RouteKey,AuthorizationType]"`.
3. Lambda: no function URL with `AuthType NONE`. No `addPermission` with `AnyPrincipal`, `ArnPrincipal('*')` or another account. A service principal carries `sourceArn`. Verify: `aws lambda get-policy --function-name F`.
4. S3: `BLOCK_ALL`, `enforceSSL: true`, `BUCKET_OWNER_ENFORCED`, no `AnyPrincipal` Allow, no ACL grant. Verify: `aws s3api get-public-access-block --bucket B`, `aws s3api get-bucket-policy --bucket B`.
5. SNS and SQS: no policy with Principal `*` or another account. Only a named service principal with `aws:SourceAccount` or `aws:SourceArn`. Queues set `enforceSSL: true`. Verify: `aws sns get-topic-attributes --topic-arn T --query Attributes.Policy`, `aws sqs get-queue-attributes --queue-url U --attribute-names Policy`.
6. KMS and Secrets Manager: default key policy only, rotation on for a customer key, no secret resource policy with `*`. Credentials stay in SSM SecureString unless an issue says otherwise.
7. IAM: no `iam.User`, no access key, no console login, no SAML provider, no OIDC provider until a pipeline exists. Every role trusts only a service principal. No `AWS` principal with another account. No Midway trust. Verify: `aws iam list-users`, `aws iam list-open-id-connect-providers`, `aws iam get-role --role-name R --query Role.AssumeRolePolicyDocument`.
8. CloudFront: never delete or replace an origin before its distribution. Destroy Web before Api and Web before Data. Delete an orphaned bucket only when `aws cloudfront list-distributions --query "DistributionList.Items[].Origins.Items[].DomainName"` does not list it. The default-certificate TLS floor stays under ADR 0002 until a custom domain exists.
9. Account and region: deploy only to account `072583796945` in `us-east-1`. Enable no opt-in region, IAM Identity Center, CodeCatalyst or AWS Organization. Call no `organizations` API.
10. Passwords: no user password in a Lambda, log, access log, metric or error body. Only a generated temporary password passes through our server, once, never stored. Tests search the log output for it.
11. Review: run `cdk synth` and grep the output for `"*"` principals, `AnyPrincipal`, `AuthorizationType: NONE`, `AuthType: NONE`, `AllowAdminCreateUserOnly: false`, `DataTraceEnabled: true` and `Principal.AWS` with a foreign account id. After a deploy, run the verify commands above and quote the output.
12. Palisade ticket or finding: stop, report the tag and the resource, and wait. Do not suppress, exempt or auto-resolve it.
