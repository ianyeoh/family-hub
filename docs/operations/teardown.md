# Teardown

Remove everything except retained data:

```
cdk destroy 'FamilyHub-dev-*'
```

## Retained data

| Resource | Stack | Where to find the name |
|---|---|---|
| Web bucket (generated name) | `FamilyHub-dev-Web` | Output `WebBucketName` |

Add each retained table and bucket here when its stack is created.
