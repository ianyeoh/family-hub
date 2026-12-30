import { defineConfig } from 'vitest/config'

const unitProject = {
  test: {
    name: 'unit',
    environment: 'node',
    include: ['**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/*.integration.test.ts', 'tools/**', 'e2e/**'],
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

export default defineConfig({ test: { projects: [unitProject, integrationProject] } })
