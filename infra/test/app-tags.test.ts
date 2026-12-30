import { App, Stack } from 'aws-cdk-lib'
import { describe, expect, it } from 'vitest'
import { applyAppTags } from '../lib/app-tags.ts'
import { buildStackName } from '../lib/stack-name.ts'

describe('F15 app tags', () => {
  it('tags a stack with the five app tags when the app tags are applied', () => {
    const app = new App()
    applyAppTags(app, 'dev')
    const name = buildStackName('dev', 'Budget')
    new Stack(app, name, { stackName: name })

    const stack = app.synth().getStackByName(name)

    expect(stack.tags).toEqual({
      project: 'family-hub',
      stage: 'dev',
      'managed-by': 'cdk',
      owner: 'dr-eggbot',
      repo: 'ianyeoh/family-hub',
    })
  })
})
