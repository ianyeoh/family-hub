const { lcpMs, tbtMs, cls } = require('./tools/performance-budgets.json')

const assertMedianRun = (maxNumericValue) => [
  'error',
  { maxNumericValue, aggregationMethod: 'median-run' },
]

module.exports = {
  ci: {
    collect: {
      staticDistDir: 'apps/web/dist',
      numberOfRuns: 3,
      settings: {
        throttlingMethod: 'simulate',
        throttling: { rttMs: 150, throughputKbps: 1638.4, cpuSlowdownMultiplier: 4 },
        chromeFlags: '--no-sandbox',
      },
    },
    assert: {
      assertions: {
        'largest-contentful-paint': assertMedianRun(lcpMs),
        'cumulative-layout-shift': assertMedianRun(cls),
        'total-blocking-time': assertMedianRun(tbtMs),
      },
    },
  },
}
