import { DEFAULT_ENDPOINT, resolveEndpoint } from './endpoint'

const START_HINT = 'Start DynamoDB Local: docker run -p 8000:8000 amazon/dynamodb-local'

export async function setup(): Promise<void> {
  const endpoint = resolveEndpoint()
  const reachable = await fetch(endpoint).then(
    () => true,
    () => false,
  )
  if (!reachable) {
    throw new Error(`${START_HINT} (${endpoint || DEFAULT_ENDPOINT})`)
  }
}
