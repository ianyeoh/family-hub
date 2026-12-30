import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isAccountMatch } from './check-aws-account.mjs'

describe('F15 account check', () => {
  it('accepts the account when actual equals expected', () => {
    assert.equal(isAccountMatch('072583796945', '072583796945'), true)
  })

  it('rejects the account when actual differs from expected', () => {
    assert.equal(isAccountMatch('111111111111', '072583796945'), false)
    assert.equal(isAccountMatch('72583796945', '072583796945'), false)
    assert.equal(isAccountMatch('', '072583796945'), false)
  })
})
