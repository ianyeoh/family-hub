import type { SsmCommand, SsmSender } from '../credential-store'

export interface RecordedCall {
  name: string
  input: Record<string, unknown>
}

export interface FakeSsmClient extends SsmSender {
  calls: RecordedCall[]
  parameters: Map<string, string>
  failWith: (error: Error | null) => void
}

function notFound(): Error {
  const error = new Error('Parameter not found')
  error.name = 'ParameterNotFound'
  return error
}

export function createFakeSsmClient(): FakeSsmClient {
  const parameters = new Map<string, string>()
  const calls: RecordedCall[] = []
  let failure: Error | null = null

  function handle(command: SsmCommand): unknown {
    const input: Record<string, unknown> = { ...command.input }
    const kind = command.constructor.name
    calls.push({ name: kind, input })
    if (failure !== null) throw failure
    const name = String(input['Name'])
    if (kind === 'PutParameterCommand') {
      parameters.set(name, String(input['Value']))
      return { Version: 1 }
    }
    if (kind === 'DeleteParameterCommand') {
      if (!parameters.delete(name)) throw notFound()
      return {}
    }
    const value = parameters.get(name)
    if (value === undefined) throw notFound()
    return { Parameter: { Name: name, Value: value } }
  }

  const client: FakeSsmClient = {
    calls,
    parameters,
    failWith: (error) => {
      failure = error
    },
    send: (command) =>
      new Promise((resolve, reject) => {
        try {
          resolve(handle(command))
        } catch (error) {
          reject(error instanceof Error ? error : new Error('failed'))
        }
      }),
  }
  return client
}
