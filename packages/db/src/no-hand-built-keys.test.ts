import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const SRC = import.meta.dirname
const KEY_LITERAL = /['"`](HH|MEMBER|PROFILE|INVITE|USER|DOC|UPD|LIST|RATE|YR|ENT|SNAP)#/

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return entry.name === 'keys' ? [] : sourceFiles(path)
    return /\.ts$/.test(entry.name) && !/\.test\.ts$/.test(entry.name) ? [path] : []
  })
}

it('finds no HH# or MEMBER# literal outside src/keys', () => {
  const offenders = sourceFiles(SRC).filter((file) => KEY_LITERAL.test(readFileSync(file, 'utf8')))

  expect(offenders).toEqual([])
})
