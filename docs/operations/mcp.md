# MCP and OAuth routes

The HTTP API has seven routes. Six serve agent access: `/mcp`, `/oauth/authorize`, `/oauth/token`, `/oauth/revoke`, `/oauth/register` and `/.well-known/{proxy+}`. The keys live in `infra/config/mcp-routes.ts`. The contract is in section 13 of `docs/contracts/CONTRACTS.md`.

## Authorisation

Every request to these routes passes the Lambda authorizer, which adds one invocation per call. The authorizer cannot be dropped for them because of the Palisade slat "API Gateway Has No Authorizer" (`operations/palisade.md`).

A path is allowed without a Cognito token only when `PUBLIC_ROUTES` in `packages/core` lists it. Until a route handler adds its entry, the authorizer refuses the path. With `FH_MCP_ORIGIN` empty, the Lambda answers 404.

## CORS preflight

A browser preflight is an `OPTIONS` request. The routes use the `ANY` method, so `OPTIONS` matches them and passes the Lambda authorizer like any other call. A preflight carries no `Authorization` header, so the authorizer refuses it unless the path is in `PUBLIC_ROUTES` for `OPTIONS`. The API has no CORS configuration of its own. Agent clients are not browsers and send no preflight.

## Latency options

If the authorizer makes the MCP latency target fail, there are two options. Each needs the owner's decision.

- A result cache keyed on the path, for the public routes only. `/mcp` is excluded: its path is public, but its token is checked in the Lambda.
- A separate authorizer with a fixed allow for these six paths.

## Deploy check

After the owner deploys, `aws apigatewayv2 get-routes` for the dev API lists the six routes, each with an authorizer. A request to each path on the API address answers 403 or 404, never 2xx.
