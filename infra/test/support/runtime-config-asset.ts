import { readFileSync } from 'node:fs'
import path from 'node:path'
import { type App, CfnResource, type Stack } from 'aws-cdk-lib'
import type { IConstruct } from 'constructs'

const RUNTIME_CONFIG_DEPLOYMENT_ID = 'RuntimeConfig'
const ZIP_SUFFIX = '.zip'

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? Object.fromEntries(Object.entries(value))
    : {}
}

function findDeploymentResource(stack: Stack): CfnResource {
  const deployment = stack.node.findChild(RUNTIME_CONFIG_DEPLOYMENT_ID)
  const resource = deployment.node.findAll().find(isDeploymentResource)
  if (!resource) throw new Error('runtime config deployment not found')
  return resource
}

function isDeploymentResource(node: IConstruct): node is CfnResource {
  return CfnResource.isCfnResource(node) && node.cfnResourceType === 'Custom::CDKBucketDeployment'
}

function findAssetFolder(
  stack: Stack,
  directory: string,
  resources: Record<string, unknown>,
): string {
  const logicalId = stack.getLogicalId(findDeploymentResource(stack))
  const keys = asRecord(asRecord(resources[logicalId]).Properties).SourceObjectKeys
  const key: unknown = Array.isArray(keys) ? keys[0] : undefined
  if (typeof key !== 'string') throw new Error('runtime config deployment has no source asset')
  return path.join(directory, `asset.${key.slice(0, -ZIP_SUFFIX.length)}`)
}

export function readRuntimeConfigAsset(app: App, stack: Stack): Record<string, unknown> {
  const assembly = app.synth()
  const template = asRecord(assembly.getStackByName(stack.stackName).template)
  const folder = findAssetFolder(stack, assembly.directory, asRecord(template.Resources))
  return asRecord(JSON.parse(readFileSync(path.join(folder, 'config.json'), 'utf8')))
}
