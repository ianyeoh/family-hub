import { App, Tags } from 'aws-cdk-lib'
import { SpikeRealtimeStack } from '../lib/spike-stack'

const app = new App()
const tags = Tags.of(app)
tags.add('project', 'family-hub')
tags.add('stage', 'dev')
tags.add('managed-by', 'cdk')
tags.add('owner', 'dr-eggbot')
tags.add('repo', 'ianyeoh/family-hub')
new SpikeRealtimeStack(app, 'FamilyHub-Dev-Spike32-Realtime', { env: { account: '072583796945', region: 'us-east-1' } })
app.synth()
