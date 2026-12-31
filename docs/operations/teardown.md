# Teardown

Remove everything except retained data:

```
cdk destroy 'FamilyHub-Dev-*'
```

Destroy `FamilyHub-Dev-Web` before `FamilyHub-Dev-Api`, because the distribution has the API as an origin.

Run it from `infra/` with `AWS_PROFILE=<admin-profile>` and `-c stage=dev`. Retained resources stay in the account after the command.

## Retained data

| Resource | Stack | Where to find the name | State |
|---|---|---|---|
| DynamoDB table `family-hub-dev-main` | `FamilyHub-Dev-Data` | Output `TableName` | not yet created |
| Bucket `family-hub-dev-documents-<account>` | `FamilyHub-Dev-Data` | Output `DocumentsBucketName` | not yet created |
| Bucket `family-hub-dev-exports-<account>` | `FamilyHub-Dev-Data` | Bucket name | not yet created |
| Cognito user pool `family-hub-dev` | `FamilyHub-Dev-Auth` | User pool id | not yet created |
| Web bucket (generated name) | `FamilyHub-Dev-Web` | Output `WebBucketName` | created |

Add each retained table and bucket here when its stack is created. Change its state to `created`.
