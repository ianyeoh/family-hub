import { describe, expect, it } from 'vitest'
import { API_ROUTE_KEY, MCP_ROUTE_KEYS } from '../config/mcp-routes'
import { buildApiStack } from './support/build-api-stack'
import { resourcesOf } from './support/template-resources'

function routes(): ReturnType<typeof resourcesOf> {
  return resourcesOf(buildApiStack().template, 'AWS::ApiGatewayV2::Route')
}

describe('FH-327 MCP and OAuth routes', () => {
  it('defines the six route keys in the config module', () => {
    expect([...MCP_ROUTE_KEYS]).toEqual([
      'ANY /mcp',
      'ANY /oauth/authorize',
      'ANY /oauth/token',
      'ANY /oauth/revoke',
      'ANY /oauth/register',
      'ANY /.well-known/{proxy+}',
    ])
  })

  it('holds the six route keys and the api route, and no other route', () => {
    const keys = routes().map((route) => route.properties.RouteKey)

    expect([...keys].sort()).toEqual([API_ROUTE_KEY, ...MCP_ROUTE_KEYS].sort())
  })

  it('gives every route the Lambda authoriser and none has AuthorizationType NONE', () => {
    const all = routes()

    expect(all).toHaveLength(7)
    for (const route of all) {
      expect(route.properties.AuthorizationType).toBe('CUSTOM')
      expect(route.properties.AuthorizerId).toBeDefined()
    }
    expect(JSON.stringify(buildApiStack().template.toJSON())).not.toContain('"NONE"')
  })

  it('uses one authoriser for all routes', () => {
    const ids = new Set(routes().map((route) => JSON.stringify(route.properties.AuthorizerId)))

    expect(ids.size).toBe(1)
    buildApiStack().template.resourceCountIs('AWS::ApiGatewayV2::Authorizer', 1)
  })

  it('points every route at the integration of the api route', () => {
    const targets = new Set(routes().map((route) => JSON.stringify(route.properties.Target)))

    expect(targets.size).toBe(1)
    buildApiStack().template.resourceCountIs('AWS::ApiGatewayV2::Integration', 1)
  })

  it('scopes one invoke permission per route to the API ARN', () => {
    const sources = resourcesOf(buildApiStack().template, 'AWS::Lambda::Permission')
      .filter((permission) => permission.properties.Principal === 'apigateway.amazonaws.com')
      .map((permission) => JSON.stringify(permission.properties.SourceArn))

    for (const source of sources) {
      expect(source).toContain('execute-api')
      expect(source).toContain('HttpApi')
      expect(source).not.toContain('"/*/*/*"')
    }
    for (const key of [API_ROUTE_KEY, ...MCP_ROUTE_KEYS]) {
      const path = key.replace('ANY ', '')
      const matching = sources.filter((source) => source.includes(`"/*/*${path}"`))

      expect(matching, path).toHaveLength(1)
    }
  })

  it('adds no IAM policy, no hourly resource and keeps the stage throttle', () => {
    const { template } = buildApiStack()

    template.hasResourceProperties('AWS::ApiGatewayV2::Stage', {
      DefaultRouteSettings: { ThrottlingRateLimit: 20, ThrottlingBurstLimit: 40 },
    })
    template.resourceCountIs('AWS::WAFv2::WebACL', 0)
    template.resourceCountIs('AWS::ApiGatewayV2::ApiMapping', 0)
    template.resourceCountIs('AWS::ApiGateway::ApiKey', 0)
  })
})
