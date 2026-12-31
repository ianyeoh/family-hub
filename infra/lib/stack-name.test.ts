import { describe, expect, it } from 'vitest'
import { STAGE_NAMES } from '../config/stages'
import { buildStackName } from './stack-name'

describe('F15 stack names', () => {
  it('prefixes the stack name with FamilyHub and the capitalised stage when building a dev budget stack name', () => {
    expect(buildStackName('dev', 'Budget')).toBe('FamilyHub-Dev-Budget')
  })

  it.each(STAGE_NAMES)(
    'names every stack FamilyHub-<Stage>-<Part> with Stage Dev or Prod when stage is %s',
    (stage) => {
      for (const part of ['Budget', 'Web', 'Data']) {
        expect(buildStackName(stage, part)).toMatch(/^FamilyHub-(Dev|Prod)-[A-Z][A-Za-z]+$/)
      }
    },
  )

  it('keeps the stage name lowercase when it is used for resource names', () => {
    expect(STAGE_NAMES).toEqual(['dev', 'prod'])
  })
})
