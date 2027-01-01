export interface RealtimeConfig {
  tableName: string
  userPoolId: string
  userPoolClientId: string
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]
  if (value === undefined || value === '') throw new Error(`${name} is not set`)
  return value
}

export function loadRealtimeConfig(env: NodeJS.ProcessEnv): RealtimeConfig {
  return {
    tableName: required(env, 'FH_TABLE_NAME'),
    userPoolId: required(env, 'FH_USER_POOL_ID'),
    userPoolClientId: required(env, 'FH_USER_POOL_CLIENT_ID'),
  }
}
