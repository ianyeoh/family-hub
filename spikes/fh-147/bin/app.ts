import { App, Tags } from 'aws-cdk-lib';
import { Spike147AuthStack } from '../lib/stack.js';

const app = new App();
new Spike147AuthStack(app, 'FamilyHub-Dev-Spike147-Auth', {
  env: { account: '072583796945', region: 'us-east-1' },
});
Tags.of(app).add('project', 'family-hub');
Tags.of(app).add('stage', 'dev');
Tags.of(app).add('managed-by', 'cdk');
Tags.of(app).add('owner', 'dr-eggbot');
Tags.of(app).add('repo', 'ianyeoh/family-hub');
