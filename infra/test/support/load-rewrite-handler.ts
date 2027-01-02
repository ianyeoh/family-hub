import { readFileSync } from 'node:fs'
import path from 'node:path'
import { runInNewContext } from 'node:vm'

interface RewriteRequest {
  uri: string
}
type RewriteHandler = (event: { request: RewriteRequest }) => RewriteRequest

function isRewriteHandler(value: unknown): value is RewriteHandler {
  return typeof value === 'function'
}

function loadRewriteHandler(): RewriteHandler {
  const code = readFileSync(path.join(import.meta.dirname, '../../lib/spa-rewrite.js'), 'utf8')
  const handler: unknown = runInNewContext(`${code}\n;handler`)
  if (!isRewriteHandler(handler)) throw new Error('spa-rewrite.js does not define handler')
  return handler
}

export function rewrite(uri: string): string {
  return loadRewriteHandler()({ request: { uri } }).uri
}
