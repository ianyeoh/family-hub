import { STAGE_LABELS, type StageName } from '../config/stages'

export function buildStackName(stage: StageName, name: string): string {
  return `FamilyHub-${STAGE_LABELS[stage]}-${name}`
}
