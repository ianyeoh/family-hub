import { App, Tags } from 'aws-cdk-lib'
import { AppendLogStack } from '../lib/append-log-stack.ts'

const app = new App()
const tags = Tags.of(app)
tags.add('project', 'family-hub')
tags.add('stage', 'dev')
tags.add('spike', '33b')
new AppendLogStack(app, 'FamilyHub-Dev-Spike33b-AppendLog', { env: { account: '072583796945', region: 'us-east-1' } })
app.synth()
