import type { Template } from 'aws-cdk-lib/assertions'

export interface ResourceView {
  properties: Record<string, unknown>
  deletionPolicy: unknown
  updateReplacePolicy: unknown
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? Object.fromEntries(Object.entries(value))
    : {}
}

export function resourcesOf(template: Template, type: string): ResourceView[] {
  return Object.values(template.findResources(type)).map((resource: unknown) => {
    const record = asRecord(resource)
    return {
      properties: asRecord(record.Properties),
      deletionPolicy: record.DeletionPolicy,
      updateReplacePolicy: record.UpdateReplacePolicy,
    }
  })
}

export function statementsOf(template: Template, type: string): Record<string, unknown>[] {
  return resourcesOf(template, type).flatMap((resource) => {
    const statements = asRecord(resource.properties.PolicyDocument).Statement
    return Array.isArray(statements) ? statements.map(asRecord) : []
  })
}

export function logicalIdsOf(template: Template): string[] {
  const json: unknown = template.toJSON()
  return Object.keys(asRecord(asRecord(json).Resources))
}

export function policyStatementsFor(
  template: Template,
  logicalIdPrefix: string,
): Record<string, unknown>[] {
  return Object.entries(template.findResources('AWS::IAM::Policy'))
    .filter(([logicalId]) => logicalId.startsWith(logicalIdPrefix))
    .flatMap(([, policy]) => {
      const document = asRecord(asRecord(asRecord(policy).Properties).PolicyDocument)
      return Array.isArray(document.Statement) ? document.Statement.map(asRecord) : []
    })
}

export function roleStatementsOf(
  template: Template,
  rolePrefix: string,
): Record<string, unknown>[] {
  return resourcesOf(template, 'AWS::IAM::Policy')
    .filter((policy) => JSON.stringify(policy.properties.Roles).includes(`"${rolePrefix}`))
    .flatMap((policy) => {
      const statements = asRecord(policy.properties.PolicyDocument).Statement
      return Array.isArray(statements) ? statements.map(asRecord) : []
    })
}
