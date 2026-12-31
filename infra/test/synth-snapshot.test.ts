import { App, Stack } from 'aws-cdk-lib'
import { Annotations, Match } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { composeFamilyHubApp } from '../lib/family-hub-app'

const SNAPSHOT_DIRECTORY = './snapshots'
const EMAIL_PATTERN = /[^\s"]+@[^\s"]+/g

function synthDevApp(): App {
  const app = new App()
  composeFamilyHubApp(app, 'dev')
  app.synth()
  return app
}

function stacksOf(app: App): Stack[] {
  return app.node.children.filter((child): child is Stack => Stack.isStack(child))
}

function redactEmails(text: string): string {
  return text.replace(EMAIL_PATTERN, '<email>')
}

function nagFindings(stack: Stack): string[] {
  const matcher = Match.anyValue()
  const annotations = Annotations.fromStack(stack)
  return [...annotations.findError('*', matcher), ...annotations.findWarning('*', matcher)]
    .map((finding) => `${finding.id}: ${JSON.stringify(finding.entry.data)}`)
    .sort()
}

describe('F29 synthesized infrastructure', () => {
  const app = synthDevApp()

  for (const stack of stacksOf(app)) {
    it(`matches the committed template for ${stack.stackName}`, async () => {
      const template = JSON.stringify(app.synth().getStackByName(stack.stackName).template, null, 2)

      await expect(redactEmails(template)).toMatchFileSnapshot(
        `${SNAPSHOT_DIRECTORY}/${stack.stackName}.template.json`,
      )
    })

    it(`matches the committed cdk-nag findings for ${stack.stackName}`, async () => {
      const findings = JSON.stringify(nagFindings(stack), null, 2)

      await expect(findings).toMatchFileSnapshot(
        `${SNAPSHOT_DIRECTORY}/${stack.stackName}.nag-findings.json`,
      )
    })
  }

  it('synthesizes at least the budget and web stacks', () => {
    const names = stacksOf(app).map((stack) => stack.stackName)

    expect(names).toEqual(['FamilyHub-Dev-Budget', 'FamilyHub-Dev-Web'])
  })
})
