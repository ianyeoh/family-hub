export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'test', 'refactor', 'docs', 'chore', 'build', 'ci', 'perf'],
    ],
    'scope-enum': [
      2,
      'always',
      [
        'core',
        'web',
        'api',
        'db',
        'infra',
        'connectors',
        'ui',
        'api-client',
        'e2e',
        'tools',
        'docs',
        'repo',
        'steering',
        'deps',
        'ci',
      ],
    ],
    'header-max-length': [2, 'always', 72],
    'subject-case': [0],
  },
}
