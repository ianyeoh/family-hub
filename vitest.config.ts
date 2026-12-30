import { defineConfig } from 'vitest/config'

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
      'apps/web/**/*.test.{ts,tsx}',
      'packages/ui/**/*.test.{ts,tsx}',
    ],
  },
}

const domProject = {
  test: {
    name: 'dom',
    environment: 'jsdom',
    include: ['apps/web/**/*.test.{ts,tsx}', 'packages/ui/**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/dist/**'],
  },
}

const integrationProject = {
  test: {
    name: 'integration',
    environment: 'node',
    include: ['**/*.integration.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
  },
}

export default defineConfig({ test: { projects: [unitProject, domProject, integrationProject] } })
