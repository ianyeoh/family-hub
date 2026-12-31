# Teardown

Remove everything except retained data:

```
cdk destroy 'FamilyHub-dev-*'
```

Run it from `infra/` with `AWS_PROFILE=<admin-profile>` and `-c stage=dev`. Retained resources stay in the account after the command.

## Retained data

| Resource | Stack | Where to find the name | State |
|---|---|---|---|
| DynamoDB table `family-hub-dev-main` | `FamilyHub-dev-Data` | Table name | not yet created |
| Bucket `family-hub-dev-documents-<account>` | `FamilyHub-dev-Data` | Bucket name | not yet created |
| Bucket `family-hub-dev-exports-<account>` | `FamilyHub-dev-Data` | Bucket name | not yet created |
| Cognito user pool `family-hub-dev` | `FamilyHub-dev-Auth` | User pool id | not yet created |
| Web bucket (generated name) | `FamilyHub-dev-Web` | Output `WebBucketName` | created |

Add each retained table and bucket here when its stack is created. Change its state to `created`.
