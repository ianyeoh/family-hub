import ts from 'typescript'

export interface QuerySource {
  file: string
  source: string
}

const HOUSEHOLD_PARAMETER = 'householdId'
const CONTEXT_TYPE = 'DbContext'

function isExported(node: ts.Node): boolean {
  return (
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node) ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
  )
}

function takesDbContext(parameters: readonly ts.ParameterDeclaration[]): boolean {
  return parameters.some((parameter) => parameter.type?.getText() === CONTEXT_TYPE)
}

function takesHouseholdId(parameters: readonly ts.ParameterDeclaration[]): boolean {
  return parameters.some((parameter) => parameter.name.getText() === HOUSEHOLD_PARAMETER)
}

function exportedFunctions(
  file: ts.SourceFile,
): { name: string; parameters: readonly ts.ParameterDeclaration[] }[] {
  const found: { name: string; parameters: readonly ts.ParameterDeclaration[] }[] = []
  for (const statement of file.statements) {
    if (!isExported(statement)) continue
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      found.push({ name: statement.name.text, parameters: statement.parameters })
    }
    if (!ts.isVariableStatement(statement)) continue
    for (const declaration of statement.declarationList.declarations) {
      const value = declaration.initializer
      if (value && (ts.isArrowFunction(value) || ts.isFunctionExpression(value))) {
        found.push({ name: declaration.name.getText(), parameters: value.parameters })
      }
    }
  }
  return found
}

export function findUnscopedQueries(
  sources: readonly QuerySource[],
  allowed: readonly string[],
): string[] {
  const unscoped: string[] = []
  for (const { file, source } of sources) {
    const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
    for (const { name, parameters } of exportedFunctions(parsed)) {
      if (takesDbContext(parameters) && !takesHouseholdId(parameters) && !allowed.includes(name)) {
        unscoped.push(name)
      }
    }
  }
  return unscoped
}
