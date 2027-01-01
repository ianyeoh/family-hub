import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const LAMBDA_BUNDLE_LIMIT_BYTES = 5 * 1024 * 1024
const DEFAULT_DIST_DIR = 'apps/api/dist'
const BUNDLE_FILE = 'index.mjs'

function toKilobytes(bytes) {
  return (bytes / 1024).toFixed(1)
}

function bundleSize(distDir, name) {
  try {
    return statSync(join(distDir, name, BUNDLE_FILE)).size
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return undefined
    throw error
  }
}

export function checkLambdaBundleSizes(distDir, limitBytes) {
  const sizes = readdirSync(distDir)
    .sort()
    .map((name) => ({ name, bytes: bundleSize(distDir, name) }))
    .filter((entry) => entry.bytes !== undefined)
  if (sizes.length === 0) throw new Error(`no bundle found in ${distDir}`)
  return { sizes, oversize: sizes.filter((entry) => entry.bytes > limitBytes) }
}

function main() {
  const distDir = process.argv[2] ?? DEFAULT_DIST_DIR
  let result
  try {
    result = checkLambdaBundleSizes(distDir, LAMBDA_BUNDLE_LIMIT_BYTES)
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
  for (const { name, bytes } of result.sizes) console.log(`${name} ${toKilobytes(bytes)} KB`)
  for (const { name, bytes } of result.oversize) {
    console.error(
      `FAIL ${name} is ${toKilobytes(bytes)} KB, limit is ${LAMBDA_BUNDLE_LIMIT_BYTES / 1024} KB`,
    )
  }
  if (result.oversize.length > 0) process.exit(1)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
