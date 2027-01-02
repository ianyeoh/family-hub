import { Match } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { buildWebApp } from './support/build-web-app'
import { rewrite } from './support/load-rewrite-handler'

describe('F21 web stack viewer request rewrite', () => {
  it('runs the rewrite function on viewer requests with the 2.0 runtime', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::CloudFront::Function', {
      FunctionConfig: { Runtime: 'cloudfront-js-2.0' },
    })
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        DefaultCacheBehavior: Match.objectLike({
          FunctionAssociations: [{ EventType: 'viewer-request', FunctionARN: Match.anyValue() }],
        }),
      }),
    })
  })

  it('leaves an api path unchanged when rewriting a viewer request', () => {
    expect(rewrite('/api/x')).toBe('/api/x')
  })

  it('rewrites an app route to the index page when rewriting a viewer request', () => {
    expect(rewrite('/lists/lst_01')).toBe('/index.html')
  })

  it('keeps a file path with an extension when rewriting a viewer request', () => {
    expect(rewrite('/assets/app.js')).toBe('/assets/app.js')
  })

  it('rewrites the root path to the index page when rewriting a viewer request', () => {
    expect(rewrite('/')).toBe('/index.html')
  })
})
