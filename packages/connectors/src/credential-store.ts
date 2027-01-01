import {
  DeleteParameterCommand,
  GetParameterCommand,
  PutParameterCommand,
} from '@aws-sdk/client-ssm'
import { toConnectionId, toHouseholdId } from '@family-hub/core'
import type { ConnectionRef } from './connector'
import { ConnectorError } from './connector-error'

export type SsmCommand = GetParameterCommand | PutParameterCommand | DeleteParameterCommand

export interface SsmSender {
  send(command: SsmCommand): Promise<unknown>
}

export interface CredentialStore {
  read(connection: ConnectionRef): Promise<string | null>
  write(connection: ConnectionRef, credential: string): Promise<void>
  remove(connection: ConnectionRef): Promise<void>
}

const PATH_PREFIX = /^\/[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)*$/

function parameterName(pathPrefix: string, connection: ConnectionRef): string {
  const householdId = toHouseholdId(connection.householdId)
  const connectionId = toConnectionId(connection.connectionId)
  return `${pathPrefix}/${householdId}/${connectionId}/credential`
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && error.name === 'ParameterNotFound'
}

function readValue(output: unknown): string | null {
  if (typeof output !== 'object' || output === null || !('Parameter' in output)) return null
  const parameter = output.Parameter
  if (typeof parameter !== 'object' || parameter === null || !('Value' in parameter)) return null
  return typeof parameter.Value === 'string' ? parameter.Value : null
}

export function createSsmCredentialStore(options: {
  client: SsmSender
  pathPrefix: string
}): CredentialStore {
  const { client, pathPrefix } = options
  if (!PATH_PREFIX.test(pathPrefix)) {
    throw new Error('pathPrefix must be an absolute path without a trailing slash')
  }

  async function send(command: SsmCommand, ignoreMissing: boolean): Promise<unknown> {
    try {
      return await client.send(command)
    } catch (error) {
      if (ignoreMissing && isNotFound(error)) return null
      throw new ConnectorError('unavailable')
    }
  }

  async function read(connection: ConnectionRef): Promise<string | null> {
    const name = parameterName(pathPrefix, connection)
    const output = await send(new GetParameterCommand({ Name: name, WithDecryption: true }), true)
    return readValue(output)
  }

  async function write(connection: ConnectionRef, credential: string): Promise<void> {
    if (credential === '') throw new Error('credential must not be empty')
    const name = parameterName(pathPrefix, connection)
    const command = new PutParameterCommand({
      Name: name,
      Value: credential,
      Type: 'SecureString',
      Overwrite: true,
      Tier: 'Standard',
    })
    await send(command, false)
  }

  async function remove(connection: ConnectionRef): Promise<void> {
    await send(new DeleteParameterCommand({ Name: parameterName(pathPrefix, connection) }), true)
  }

  return { read, write, remove }
}
