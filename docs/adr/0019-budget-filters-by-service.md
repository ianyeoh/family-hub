# 0019. Filter the dev budget by service

Status: accepted
Date: 2026-12-31
Decided by: the repository owner

## Context

`FamilyHub-Dev-Budget` filtered on the cost allocation tag `user:project$family-hub`. The dev account is a linked account. `aws ce list-cost-allocation-tags` returns `Linked account doesn't have access to cost allocation tags`, so only the payer account can activate the `project` tag. While the tag is inactive, the budget counts no spend and its alerts cannot fire. Raised in #129.

## Options

| Option | For | Against |
|---|---|---|
| Wait for the payer to activate the tag | Exact per-project spend | Not in our control, no date |
| Filter by `Service` | Works in a linked account, no payer action | Counts other projects' use of the same services in the shared account |
| Filter by linked account | Works in a linked account | Counts every project in the account, including services we do not use |
| No filter | Simplest | Counts unrelated spend |

## Decision

Filter the budget by `Service`: AWS Lambda, Amazon API Gateway, Amazon DynamoDB, Amazon Simple Storage Service, Amazon CloudFront, Amazon Cognito, Amazon Simple Email Service, AWS AppSync, AmazonCloudWatch, AWS Key Management Service, Amazon Simple Queue Service, Amazon Simple Notification Service, Amazon EventBridge, CloudWatch Events, AWS Secrets Manager and AWS Systems Manager. The list is the exported constant `BUDGETED_SERVICES` in `infra/lib/budget-stack.ts`, and a test checks that every service the ADRs and contracts name is in it. The limit stays at USD 10 per month with alerts at 50%, 80% and 100%. The stack tags stay in place. Revisit the filter when the payer activates the `project` tag.

## Consequences

The budget counts only the services in the list. Spend on any other service is not counted. It also counts other projects' use of the listed services in this shared account, so it over-counts and alerts can fire early. A new service the project adopts must be added to `BUDGETED_SERVICES`. Supersedes the tag filter in ADR 0015.
