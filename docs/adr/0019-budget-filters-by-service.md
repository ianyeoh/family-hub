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

Filter the budget by `Service`: AWS Lambda, Amazon API Gateway, Amazon DynamoDB, Amazon Simple Storage Service, Amazon CloudFront, Amazon Cognito and Amazon Simple Email Service. The limit stays at USD 10 per month with alerts at 50%, 80% and 100%. The stack tags stay in place. Revisit the filter when the payer activates the `project` tag.

## Consequences

The budget can over-count when another project in the shared account uses the same services, so alerts may fire early. They do not fire late. A new service the project adopts must be added to the filter list. Supersedes the tag filter in ADR 0015.
