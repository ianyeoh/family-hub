import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const HEX_COLOUR = /#[0-9a-fA-F]{3,8}\b/
const MIN_COMPONENT_FILES = 5
const componentsDir = join(import.meta.dirname, '../components')
const sourceFiles = readdirSync(componentsDir).filter((name) => !/\.test\.tsx?$/.test(name))

describe('FH-15 components use tokens only', () => {
  it('has component files to check', () => {
    expect(sourceFiles.length).toBeGreaterThanOrEqual(MIN_COMPONENT_FILES)
  })

  it.each(sourceFiles)('has no hex colour in %s', (name) => {
    const source = readFileSync(join(componentsDir, name), 'utf8')

    expect(source).not.toMatch(HEX_COLOUR)
  })
})
