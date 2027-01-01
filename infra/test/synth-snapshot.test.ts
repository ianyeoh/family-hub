import { readFileSync } from 'node:fs'
import path from 'node:path'
import { App, Stack } from 'aws-cdk-lib'
import { describe, expect, it } from 'vitest'
import { composeFamilyHubApp } from '../lib/family-hub-app'
import { FIXTURE_LAMBDA_DIST } from './support/lambda-fixture'

const SNAPSHOT_DIRECTORY = './snapshots'
const EMAIL_PATTERN = /[^\s"]+@[^\s"]+/g

function synthDevApp(): App {
  const app = new App()
  composeFamilyHubApp(app, 'dev', { lambdaDistPath: FIXTURE_LAMBDA_DIST })
  app.synth()
  return app
}

function stacksOf(app: App): Stack[] {
  return app.node.children.filter((child): child is Stack => Stack.isStack(child))
}

function redactEmails(text: string): string {
  return text.replace(EMAIL_PATTERN, '<email>')
}

function pluginReportsOf(app: App): unknown {
  const reportPath = path.join(app.synth().directory, 'validation-report.json')
  const report: unknown = JSON.parse(readFileSync(reportPath, 'utf8'))
  if (typeof report !== 'object' || report === null)
    throw new Error('validation report is not an object')
  return Reflect.get(report, 'pluginReports')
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
  }

  it('reports no unacknowledged cdk-nag findings for the app', () => {
    expect(pluginReportsOf(app)).toEqual([])
  })

  it('synthesizes the budget, data, web, auth, api and realtime stacks', () => {
    const names = stacksOf(app).map((stack) => stack.stackName)

    expect(names).toEqual([
      'FamilyHub-Dev-Budget',
      'FamilyHub-Dev-Data',
      'FamilyHub-Dev-Auth',
      'FamilyHub-Dev-Realtime',
      'FamilyHub-Dev-Api',
      'FamilyHub-Dev-Web',
    ])
  })

  it('orders the api stack after the data, auth and realtime stacks', () => {
    const api = stacksOf(app).find((stack) => stack.stackName === 'FamilyHub-Dev-Api')
    const dependencyNames = api?.dependencies.map((stack) => stack.stackName)

    expect(dependencyNames).toEqual(
      expect.arrayContaining([
        'FamilyHub-Dev-Data',
        'FamilyHub-Dev-Auth',
        'FamilyHub-Dev-Realtime',
      ]),
    )
  })

  it('orders the web stack after the api and auth stacks', () => {
    const web = stacksOf(app).find((stack) => stack.stackName === 'FamilyHub-Dev-Web')
    const dependencyNames = web?.dependencies.map((stack) => stack.stackName)

    expect(dependencyNames).toEqual(
      expect.arrayContaining(['FamilyHub-Dev-Api', 'FamilyHub-Dev-Auth']),
    )
  })

  it('orders the auth stack after the budget stack', () => {
    const auth = stacksOf(app).find((stack) => stack.stackName === 'FamilyHub-Dev-Auth')
    const dependencyNames = auth?.dependencies.map((stack) => stack.stackName)

    expect(dependencyNames).toContain('FamilyHub-Dev-Budget')
  })

  it('orders the realtime stack after the data and auth stacks', () => {
    const realtime = stacksOf(app).find((stack) => stack.stackName === 'FamilyHub-Dev-Realtime')
    const dependencyNames = realtime?.dependencies.map((stack) => stack.stackName)

    expect(dependencyNames).toEqual(
      expect.arrayContaining(['FamilyHub-Dev-Data', 'FamilyHub-Dev-Auth']),
    )
  })
})
