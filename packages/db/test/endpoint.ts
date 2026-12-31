export const DEFAULT_ENDPOINT = 'http://127.0.0.1:8000'

export function resolveEndpoint(): string {
  return process.env['FH_DYNAMODB_ENDPOINT'] ?? DEFAULT_ENDPOINT
}
