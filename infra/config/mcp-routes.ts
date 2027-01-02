export const API_ROUTE_KEY = 'ANY /api/{proxy+}'

export const MCP_ROUTE_KEYS = [
  'ANY /mcp',
  'ANY /oauth/authorize',
  'ANY /oauth/token',
  'ANY /oauth/revoke',
  'ANY /oauth/register',
  'ANY /.well-known/{proxy+}',
] as const
