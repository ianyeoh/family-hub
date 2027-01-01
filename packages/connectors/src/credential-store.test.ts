import { inspect } from 'node:util'
import { toConnectionId, toHouseholdId } from '@family-hub/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConnectorError } from './connector-error'
import { createSsmCredentialStore, type CredentialStore } from './credential-store'
import { createFakeSsmClient, type FakeSsmClient } from './testing/fake-ssm-client'

const REF = {
  householdId: toHouseholdId('hh_01HZX3K9M2Q7R8S5T6V0W1XY2A'),
  connectionId: toConnectionId('con_01HZX3K9M2Q7R8S5T6V0W1XY2A'),
}
const PREFIX = '/family-hub/dev/connections'
const PATH = `${PREFIX}/${REF.householdId}/${REF.connectionId}/credential`
const SECRET = 'abcd-efgh-ijkl-mnop-SECRET'

function setup(): { client: FakeSsmClient; store: CredentialStore } {
  const client = createFakeSsmClient()
  return { client, store: createSsmCredentialStore({ client, pathPrefix: PREFIX }) }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('FH-75 createSsmCredentialStore', () => {
  it('createSsmCredentialStore writes a SecureString at the connection path and reads it back', async () => {
    const { client, store } = setup()

    await store.write(REF, SECRET)

    expect(client.calls[0]).toEqual({
      name: 'PutParameterCommand',
      input: { Name: PATH, Value: SECRET, Type: 'SecureString', Overwrite: true, Tier: 'Standard' },
    })
    await expect(store.read(REF)).resolves.toBe(SECRET)
    expect(client.calls[1]?.input).toEqual({ Name: PATH, WithDecryption: true })
  })

  it('createSsmCredentialStore returns null when the parameter does not exist', async () => {
    await expect(setup().store.read(REF)).resolves.toBeNull()
  })

  it('createSsmCredentialStore ignores a missing parameter on remove', async () => {
    await expect(setup().store.remove(REF)).resolves.toBeUndefined()
  })

  it('removes the parameter at the connection path', async () => {
    const { client, store } = setup()
    await store.write(REF, SECRET)

    await store.remove(REF)

    expect(client.calls[1]).toEqual({ name: 'DeleteParameterCommand', input: { Name: PATH } })
    expect(client.parameters.size).toBe(0)
  })

  it('refuses a household or connection id that is not an id', async () => {
    const { client, store } = setup()
    const badConnection = Object.assign({}, REF, { connectionId: '../x' })
    const badHousehold = Object.assign({}, REF, { householdId: 'a/b' })

    await expect(store.read(badConnection)).rejects.toThrow()
    await expect(store.remove(badHousehold)).rejects.toThrow()
    expect(client.calls).toEqual([])
  })

  it('keeps a credential out of reach of another household with the same connection id', async () => {
    const { client, store } = setup()
    const other = Object.assign({}, REF, {
      householdId: toHouseholdId('hh_01HZX3K9M2Q7R8S5T6V0W1XY2B'),
    })
    await store.write(REF, SECRET)

    await expect(store.read(other)).resolves.toBeNull()
    await store.write(other, 'other-household-value')
    await store.remove(other)

    const names = client.calls.map((call) => call.input['Name'])
    expect(names[1]).not.toBe(PATH)
    expect(names[2]).not.toBe(PATH)
    expect(names[3]).not.toBe(PATH)
    expect(client.parameters.get(PATH)).toBe(SECRET)
  })

  it('refuses to write an empty credential', async () => {
    const { client, store } = setup()

    await expect(store.write(REF, '')).rejects.toThrow()
    expect(client.calls).toEqual([])
  })

  it('refuses a path prefix that is not an absolute path without a trailing slash', () => {
    const client = createFakeSsmClient()

    for (const pathPrefix of ['', 'family-hub', '/family-hub/', '/a b']) {
      expect(() => createSsmCredentialStore({ client, pathPrefix })).toThrow()
    }
  })

  it('reports an SSM failure as unavailable', async () => {
    const { client, store } = setup()
    client.failWith(new Error('throttled'))

    const failure = await store.read(REF).catch((e: unknown) => e)

    expect(failure).toBeInstanceOf(ConnectorError)
    expect(failure).toMatchObject({ kind: 'unavailable' })
  })

  it('a failing call logs no credential and the error object holds none', async () => {
    const { client, store } = setup()
    const sink: string[] = []
    const capture = (chunk: unknown): boolean => {
      sink.push(String(chunk))
      return true
    }
    vi.spyOn(process.stdout, 'write').mockImplementation(capture)
    vi.spyOn(process.stderr, 'write').mockImplementation(capture)
    for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        sink.push(args.map(String).join(' '))
      })
    }
    client.failWith(new Error(`request failed for value ${SECRET}`, { cause: { Value: SECRET } }))

    const failure = await store.write(REF, SECRET).catch((e: unknown) => e)

    if (!(failure instanceof ConnectorError)) throw new Error('expected a ConnectorError')
    const everything = [
      inspect(failure, { depth: 8, showHidden: true }),
      JSON.stringify(failure),
      ...sink,
    ].join('\n')
    expect(everything).not.toContain(SECRET)
  })
})
