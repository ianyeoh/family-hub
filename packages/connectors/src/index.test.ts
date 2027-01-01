import { expect, it } from 'vitest'

it('exports only the connector error and the credential store factory at runtime', async () => {
  const entry = await import('./index')

  expect(Object.keys(entry).sort()).toEqual(['ConnectorError', 'createSsmCredentialStore'])
})
