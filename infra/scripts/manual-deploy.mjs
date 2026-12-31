import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HASHED_ASSETS_CACHE = 'public,max-age=31536000,immutable'

export function assertTarget(actual, expected) {
  if (actual.account !== expected.account) {
    throw new Error(`Refusing to deploy: account ${actual.account} is not ${expected.account}`)
  }
  if (actual.region !== expected.region) {
    throw new Error(`Refusing to deploy: region ${actual.region} is not ${expected.region}`)
  }
}

export function resolveRegion(env, configured) {
  const candidates = [env.AWS_REGION, env.AWS_DEFAULT_REGION, configured].filter(Boolean)
  return new Set(candidates).size === 1 ? candidates[0] : candidates.join(',')
}

export function parseStackOutputs(description) {
  const stack = description.Stacks?.[0]
  if (!stack) throw new Error('Stack not found')
  const outputs = Object.fromEntries(
    (stack.Outputs ?? []).map((output) => [output.OutputKey, output.OutputValue]),
  )
  for (const key of ['WebOrigin', 'WebBucketName']) {
    if (!outputs[key]) throw new Error(`Stack output ${key} is missing`)
  }
  return { webOrigin: outputs.WebOrigin, bucket: outputs.WebBucketName }
}

export function parseDistributionId(distributions, webOrigin) {
  const domain = new URL(webOrigin).host
  const match = distributions.find((distribution) => distribution.DomainName === domain)
  if (!match) throw new Error(`No distribution serves ${domain}`)
  return match.Id
}

export function buildPublishCommands(bucket, distDir, distributionId) {
  return [
    [
      's3',
      'sync',
      `${distDir}/assets`,
      `s3://${bucket}/assets`,
      '--delete',
      '--cache-control',
      HASHED_ASSETS_CACHE,
    ],
    [
      's3',
      'sync',
      distDir,
      `s3://${bucket}`,
      '--delete',
      '--exclude',
      'assets/*',
      '--exclude',
      'config.json',
      '--cache-control',
      'no-cache',
    ],
    ['cloudfront', 'create-invalidation', '--distribution-id', distributionId, '--paths', '/*'],
  ]
}

export function deploy({ target, stackName, distDir, runAws, build, env }) {
  const actual = {
    account: runAws([
      'sts',
      'get-caller-identity',
      '--query',
      'Account',
      '--output',
      'text',
    ]).trim(),
    region: resolveRegion(env, runAws(['configure', 'get', 'region']).trim()),
  }
  assertTarget(actual, target)
  build()
  const description = JSON.parse(
    runAws(['cloudformation', 'describe-stacks', '--stack-name', stackName, '--output', 'json']),
  )
  const { webOrigin, bucket } = parseStackOutputs(description)
  const distributions = JSON.parse(
    runAws([
      'cloudfront',
      'list-distributions',
      '--query',
      'DistributionList.Items[].{Id:Id,DomainName:DomainName}',
      '--output',
      'json',
    ]),
  )
  const distributionId = parseDistributionId(distributions, webOrigin)
  for (const command of buildPublishCommands(bucket, distDir, distributionId)) runAws(command)
  return { webOrigin, bucket, distributionId }
}

async function main() {
  const { getStageConfig } = await import('../config/stages.ts')
  const { buildStackName } = await import('../lib/stack-name.ts')
  const config = getStageConfig('dev')
  const target = { account: config.account, region: config.region }
  const runAws = (args) => {
    const withRegion = args[0] === 'configure' ? args : [...args, '--region', target.region]
    try {
      return execFileSync('aws', withRegion, {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit'],
      })
    } catch (error) {
      if (args[0] === 'configure') return ''
      throw error
    }
  }
  const build = () =>
    execFileSync('pnpm', ['--filter', '@family-hub/web', 'build'], { stdio: 'inherit' })
  const result = deploy({
    target,
    stackName: buildStackName('dev', 'Web'),
    distDir: fileURLToPath(new URL('../../apps/web/dist', import.meta.url)),
    runAws,
    build,
    env: process.env,
  })
  console.log(`published to ${result.webOrigin}`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
