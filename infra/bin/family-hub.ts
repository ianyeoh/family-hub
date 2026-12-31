import { App } from 'aws-cdk-lib'
import { parseStageName } from '../config/stages'
import { composeFamilyHubApp } from '../lib/family-hub-app'

const app = new App()
composeFamilyHubApp(app, parseStageName(app.node.tryGetContext('stage')))
app.synth()
