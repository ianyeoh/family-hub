# 0006. Host the web app on S3 and CloudFront at the default URL

Status: accepted
Date: 2026-12-30
Decided by: the repository owner

## Context

The app is a few megabytes of static files. No custom domain is used for now. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| Private S3 bucket and CloudFront with origin access control | About $0.05 a month for one household | None at this size |
| CloudFront flat-rate plan | $0 on the Free plan | Included limits not checked |
| AWS Amplify Hosting | Managed build and hosting | Extra layer over the same services, not assessed |

## Decision

A private S3 bucket behind CloudFront with origin access control. The API sits under `/api/*` on the same distribution. All URLs are the default CloudFront and AWS hosts, with no Route 53 zone and no ACM certificate.

## Consequences

An installed app, its storage and push subscriptions are bound to the origin. A later custom domain means every device reinstalls. The distribution is retained.
