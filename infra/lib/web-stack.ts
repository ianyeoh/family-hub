import { Stack, type StackProps } from 'aws-cdk-lib'
import type { Construct } from 'constructs'
import type { StageConfig, StageName } from '../config/stages'

export interface WebStackProps extends StackProps {
  stage: StageName
  config: StageConfig
}

export class WebStack extends Stack {
  readonly stage: StageName

  constructor(scope: Construct, id: string, props: WebStackProps) {
    super(scope, id, props)
    this.stage = props.stage
  }
}
