# Founding invite

The first household has no member who can invite. An operator writes an invite of kind `found` with `pnpm admin:invite`. The link leads to sign-up and then to the create-household screen.

## Create the invite

1. Sign in to the dev account with the operator profile.
2. Read the table name and region from the stack outputs of `FamilyHub-Dev-Data` and the stage config.
3. Run the script from the repository root:

```sh
FH_TABLE_NAME=<table> FH_REGION=<region> FH_WEB_ORIGIN=<web origin> pnpm admin:invite --hours 72
```

`--hours` is a whole number from 1 to 168 and defaults to 72. The script prints the link and the expiry. Send the link to the first admin through a private channel.

## Rules

- The token appears once, in the printed link. Only its hash is stored.
- A found invite has no revoke route. An unused link stays valid until the printed expiry.
- The link works once. A second `join` with the same token answers 409.
- The person creates a username and password, then the create-household screen opens.
