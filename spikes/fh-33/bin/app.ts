import { App, Tags } from 'aws-cdk-lib'
import { SpikeAppendStack } from '../lib/spike-append-stack.ts'

const app = new App()
const tags = Tags.of(app)
tags.add('project', 'family-hub')
tags.add('stage', 'dev')
tags.add('spike', '33')
new SpikeAppendStack(app, 'FamilyHub-Dev-Spike33-Append', {
  env: { account: '072583796945', region: 'us-east-1' },
  memorySize: Number(app.node.tryGetContext('memory') ?? 512),
})
app.synth()
