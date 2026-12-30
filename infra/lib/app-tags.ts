import { type App, Tags } from 'aws-cdk-lib'
import type { StageName } from '../config/stages'

export function applyAppTags(app: App, stage: StageName): void {
  const tags = Tags.of(app)
  tags.add('project', 'family-hub')
  tags.add('stage', stage)
  tags.add('managed-by', 'cdk')
  tags.add('owner', 'dr-eggbot')
  tags.add('repo', 'ianyeoh/family-hub')
}
