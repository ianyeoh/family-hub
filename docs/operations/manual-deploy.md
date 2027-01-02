# Manual deploy

The dev stage is deployed by hand from a developer machine. There is no deploy pipeline.

## When to run it

Run it after a change to `main` that touches `infra/` or `apps/web/`. Only the repository owner runs it, with the profile of the dev account.

- Account `072583796945`, region `us-east-1`. The script refuses any other account or region.
- `AWS_PROFILE` selects the profile. Do not put keys in a file or a command.

## Order

1. Check out the latest `main`, then `pnpm install --frozen-lockfile`.
2. Preview. Read the whole output and check it against the Palisade checklist. Stop on any replace or delete you did not expect.

```
AWS_PROFILE=<admin-profile> pnpm cdk:diff
```

3. Deploy the stacks in dependency order: Budget, Data, Auth, Realtime, Api, Web. Web reads the Realtime hosts and the user pool id, and Auth, Realtime and Api bundle the Lambda code, so `pnpm cdk:diff` and `pnpm cdk:synth` build it first. A direct `cdk deploy` needs `pnpm --filter @family-hub/api build:lambdas` beforehand.

```
AWS_PROFILE=<admin-profile> pnpm --filter @family-hub/api build:lambdas
AWS_PROFILE=<admin-profile> pnpm --filter @family-hub/infra exec cdk deploy FamilyHub-Dev-Budget -c stage=dev
AWS_PROFILE=<admin-profile> pnpm --filter @family-hub/infra exec cdk deploy FamilyHub-Dev-Data FamilyHub-Dev-Auth FamilyHub-Dev-Realtime FamilyHub-Dev-Api FamilyHub-Dev-Web -c stage=dev
```

4. Publish the web app.

```
AWS_PROFILE=<admin-profile> pnpm deploy:web
```

## What the publish script does

1. Reads the account and region. It stops unless they are `072583796945` and `us-east-1`.
2. Builds `apps/web`.
3. Reads `WebBucketName` and `WebOrigin` from the `FamilyHub-Dev-Web` stack outputs, and finds the distribution that serves `WebOrigin`.
4. Syncs `assets/` with `public,max-age=31536000,immutable`.
5. Syncs the rest, including `index.html` and the service worker files, with `no-cache`, and deletes files that are no longer built.
6. Invalidates `/*` on the distribution.

## Palisade checklist

Check the diff and the synth output against the Palisade checklist in [`docs/steering/aws-cdk.md`](../steering/aws-cdk.md). Stop on any finding and report it.

## Verify after a deploy

```
aws s3api get-public-access-block --bucket <WebBucketName>
aws s3api get-bucket-policy --bucket <WebBucketName>
aws iam list-users
aws iam list-open-id-connect-providers
aws cloudfront list-distributions --query "DistributionList.Items[].Origins.Items[].DomainName"
curl -sI <WebOrigin>
```

Quote the output in the change that triggered the deploy. Also fetch `/config.json` and check that `realtimeHttpHost`, `realtimeRealtimeHost` and `cognitoUserPoolId` are not empty, and call `/api/health` (it must return 200). Add the commands for Cognito, API Gateway, Lambda, SNS and SQS when those stacks exist.
