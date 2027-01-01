import { defineConfig } from 'vitest/config'
import coverageFloor from './coverage-floor.json' with { type: 'json' }

const coverageThresholds = {
  'packages/core/src/**': coverageFloor.core,
  ...Object.fromEntries(
    [
      'apps/web/src/**',
      'apps/api/src/**',
      'packages/db/src/**',
      'packages/connectors/src/**',
      'packages/api-client/src/**',
      'packages/ui/src/**',
      'infra/lib/**',
    ].map((glob) => [glob, coverageFloor.default]),
  ),
}

const coverage = {
  provider: 'v8' as const,
  reporter: ['text-summary', 'lcovonly'],
  reportsDirectory: 'coverage',
  include: ['apps/*/src/**', 'packages/*/src/**', 'infra/lib/**'],
  exclude: [
    '**/*.test.{ts,tsx}',
    '**/*.integration.test.ts',
    '**/testing/**',
    'infra/lib/spa-rewrite.js',
  ],
  thresholds: coverageThresholds,
}

const unitProject = {
  test: {
    name: 'unit',
    environment: 'node',
    include: ['**/*.test.{ts,tsx}'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/*.integration.test.ts',
      'tools/**',
      'e2e/**',
      'infra/**',
      'apps/web/**/*.test.{ts,tsx}',
      'packages/ui/**/*.test.{ts,tsx}',
      'apps/api/src/isolation/**',
    ],
  },
}

const infraProject = {
  test: {
    name: 'infra',
    environment: 'node',
    testTimeout: 30_000,
    include: ['infra/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/*.integration.test.ts'],
  },
}

const domProject = {
  resolve: { conditions: ['module-sync', 'module', 'browser', 'development|production'] },
  test: {
    name: 'dom',
    environment: 'jsdom',
    setupFiles: ['apps/web/src/testing/setup-native-modpow.ts'],
    include: ['apps/web/**/*.test.{ts,tsx}', 'packages/ui/**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/dist/**'],
  },
}

const integrationProject = {
  test: {
    name: 'integration',
    environment: 'node',
    testTimeout: 30_000,
    globalSetup: ['packages/db/test/global-setup.ts'],
    include: ['**/*.integration.test.ts', 'apps/api/src/isolation/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
  },
}

export default defineConfig({
  test: { projects: [unitProject, infraProject, domProject, integrationProject], coverage },
})
