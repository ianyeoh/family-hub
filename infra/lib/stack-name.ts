import type { StageName } from '../config/stages'

export function buildStackName(stage: StageName, name: string): string {
  return `FamilyHub-${stage}-${name}`
}
