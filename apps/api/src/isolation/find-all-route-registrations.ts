import ts from 'typescript'
import type { QuerySource } from './find-unscoped-queries'

function isAllRegistration(node: ts.Node): node is ts.CallExpression {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return false
  const [first] = node.arguments
  return (
    node.expression.name.text === 'all' &&
    first !== undefined &&
    (ts.isStringLiteralLike(first) || ts.isTemplateExpression(first))
  )
}

function routePath(call: ts.CallExpression): string {
  return (call.arguments[0]?.getText() ?? '').slice(1, -1)
}

export function findAllRouteRegistrations(sources: readonly QuerySource[]): string[] {
  const found: string[] = []
  for (const { file, source } of sources) {
    const visit = (node: ts.Node): void => {
      if (isAllRegistration(node)) found.push(`${file}: all ${routePath(node)}`)
      ts.forEachChild(node, visit)
    }
    visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true))
  }
  return found
}
