const ALLOWED_IMPORTS = {
  'apps/web': ['packages/ui', 'packages/api-client', 'packages/core'],
  'apps/api': ['packages/db', 'packages/connectors', 'packages/core'],
  'packages/core': [],
  'packages/db': ['packages/core'],
  'packages/connectors': ['packages/core'],
  'packages/api-client': ['packages/core'],
  'packages/ui': ['packages/core'],
  e2e: ['packages/core', 'packages/api-client'],
  tools: ['packages/core', 'infra/scripts', 'infra/config'],
  infra: [],
}

const WORKSPACE_FOLDERS = Object.keys(ALLOWED_IMPORTS)

const folderPattern = (folders) => `^(${folders.join('|')})/`

const ruleName = (from) => `${from.replaceAll('/', '-')}-allowed-imports`

const allowedImportsRule = (from) => ({
  name: ruleName(from),
  severity: 'error',
  from: { path: folderPattern([from]) },
  to: {
    path: folderPattern(WORKSPACE_FOLDERS),
    pathNot: folderPattern([from, ...ALLOWED_IMPORTS[from]]),
  },
})

const PUBLIC_ENTRY_ONLY = {
  name: 'public-entry-only',
  severity: 'error',
  from: { path: '^(apps|packages)/([^/]+)/' },
  to: {
    path: '^(apps|packages)/[^/]+/src/',
    pathNot: [
      '^$1/$2/',
      '^(apps|packages)/[^/]+/src/index\\.ts$',
      '^packages/core/src/testing/index\\.ts$',
      '^packages/ui/src/tokens/[^/]+\\.css$',
    ],
  },
}

const CRDT_ONLY_IN_CORE_DOCUMENTS = {
  name: 'crdt-only-in-core-documents',
  severity: 'error',
  from: { pathNot: '^packages/core/src/(documents/|testing/raw-document-edit\\.ts$)' },
  to: { path: 'node_modules/(yjs|loro-crdt)/' },
}

const CORE_NO_AWS_SDK = {
  name: 'core-no-aws-sdk',
  severity: 'error',
  from: { path: '^packages/core/' },
  to: { path: 'node_modules/@aws-sdk/' },
}

const NO_CIRCULAR = {
  name: 'no-circular',
  severity: 'error',
  from: {},
  to: { circular: true },
}

const NOT_RESOLVABLE = {
  name: 'not-resolvable',
  severity: 'error',
  from: {},
  to: { couldNotResolve: true },
}

module.exports = {
  forbidden: [
    ...WORKSPACE_FOLDERS.map(allowedImportsRule),
    PUBLIC_ENTRY_ONLY,
    CRDT_ONLY_IN_CORE_DOCUMENTS,
    CORE_NO_AWS_SDK,
    NO_CIRCULAR,
    NOT_RESOLVABLE,
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '^((apps|packages)/[^/]+|infra|e2e|tools)/(dist|build|coverage|cdk\\.out)/' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
    tsConfig: { fileName: 'tsconfig.base.json' },
  },
}
