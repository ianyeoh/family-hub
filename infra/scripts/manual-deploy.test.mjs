import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  assertTarget,
  buildPublishCommands,
  deploy,
  parseDistributionId,
  parseStackOutputs,
  resolveRegion,
} from './manual-deploy.mjs'

const TARGET = { account: '072583796945', region: 'us-east-1' }
const OUTPUTS = {
  Stacks: [
    {
      Outputs: [
        { OutputKey: 'WebOrigin', OutputValue: 'https://d111.cloudfront.net' },
        { OutputKey: 'WebBucketName', OutputValue: 'bucket-1' },
      ],
    },
  ],
}

describe('assertTarget', () => {
  it('accepts the dev account in us-east-1', () => {
    assert.doesNotThrow(() => assertTarget(TARGET, TARGET))
  })

  it('refuses another account', () => {
    assert.throws(
      () => assertTarget({ account: '111111111111', region: 'us-east-1' }, TARGET),
      /account/,
    )
  })

  it('refuses another region', () => {
    assert.throws(
      () => assertTarget({ account: '072583796945', region: 'eu-west-1' }, TARGET),
      /region/,
    )
  })

  it('refuses an empty region', () => {
    assert.throws(() => assertTarget({ account: '072583796945', region: '' }, TARGET), /region/)
  })
})

describe('resolveRegion', () => {
  it('returns the shared region', () => {
    assert.equal(resolveRegion({ AWS_REGION: 'us-east-1' }, 'us-east-1'), 'us-east-1')
    assert.equal(resolveRegion({}, 'us-east-1'), 'us-east-1')
  })

  it('returns a value that fails the check when sources disagree', () => {
    assert.notEqual(resolveRegion({ AWS_REGION: 'eu-west-1' }, 'us-east-1'), 'us-east-1')
  })

  it('returns an empty region when none is set', () => {
    assert.equal(resolveRegion({}, ''), '')
  })
})

describe('parseStackOutputs', () => {
  it('reads the origin and the bucket', () => {
    assert.deepEqual(parseStackOutputs(OUTPUTS), {
      webOrigin: 'https://d111.cloudfront.net',
      bucket: 'bucket-1',
    })
  })

  it('fails when an output is missing', () => {
    assert.throws(() => parseStackOutputs({ Stacks: [{ Outputs: [] }] }), /WebOrigin/)
    assert.throws(() => parseStackOutputs({ Stacks: [] }), /Stack/)
  })
})

describe('parseDistributionId', () => {
  it('returns the id whose domain matches the origin', () => {
    const items = [
      { Id: 'EOTHER', DomainName: 'd222.cloudfront.net' },
      { Id: 'EMINE', DomainName: 'd111.cloudfront.net' },
    ]
    assert.equal(parseDistributionId(items, 'https://d111.cloudfront.net'), 'EMINE')
  })

  it('fails when no distribution matches', () => {
    assert.throws(() => parseDistributionId([], 'https://d111.cloudfront.net'), /distribution/)
  })
})

describe('buildPublishCommands', () => {
  const commands = buildPublishCommands('bucket-1', 'dist', 'EMINE')

  it('uploads hashed assets with a one year immutable cache', () => {
    assert.deepEqual(commands[0], [
      's3',
      'sync',
      'dist/assets',
      's3://bucket-1/assets',
      '--delete',
      '--cache-control',
      'public,max-age=31536000,immutable',
    ])
  })

  it('uploads everything else without caching, deletes stale files and keeps config.json', () => {
    assert.deepEqual(commands[1], [
      's3',
      'sync',
      'dist',
      's3://bucket-1',
      '--delete',
      '--exclude',
      'assets/*',
      '--exclude',
      'config.json',
      '--cache-control',
      'no-cache',
    ])
  })

  it('invalidates every path last', () => {
    assert.deepEqual(commands[2], [
      'cloudfront',
      'create-invalidation',
      '--distribution-id',
      'EMINE',
      '--paths',
      '/*',
    ])
    assert.equal(commands.length, 3)
  })
})

describe('deploy', () => {
  function fakeRunner(identity, calls) {
    return (args) => {
      calls.push(args)
      if (args[0] === 'sts') return identity.account
      if (args[0] === 'configure') return identity.region
      if (args[0] === 'cloudformation') return JSON.stringify(OUTPUTS)
      if (args[1] === 'list-distributions') {
        return JSON.stringify([{ Id: 'EMINE', DomainName: 'd111.cloudfront.net' }])
      }
      return ''
    }
  }

  it('builds, then publishes, in order', () => {
    const calls = []
    const steps = []
    deploy({
      target: TARGET,
      stackName: 'FamilyHub-Dev-Web',
      distDir: 'dist',
      runAws: fakeRunner(TARGET, calls),
      build: () => steps.push('build'),
      env: {},
    })
    assert.deepEqual(steps, ['build'])
    assert.deepEqual(
      calls.map((call) => call.slice(0, 2).join(' ')),
      [
        'sts get-caller-identity',
        'configure get',
        'cloudformation describe-stacks',
        'cloudfront list-distributions',
        's3 sync',
        's3 sync',
        'cloudfront create-invalidation',
      ],
    )
  })

  it('stops before building when the account is wrong', () => {
    const calls = []
    const steps = []
    assert.throws(
      () =>
        deploy({
          target: TARGET,
          stackName: 'FamilyHub-Dev-Web',
          distDir: 'dist',
          runAws: fakeRunner({ account: '111111111111', region: 'us-east-1' }, calls),
          build: () => steps.push('build'),
          env: {},
        }),
      /account/,
    )
    assert.deepEqual(steps, [])
    assert.equal(calls.length, 2)
  })
})
