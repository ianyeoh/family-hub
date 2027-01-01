import { AppError } from '@family-hub/core'
import type { Context } from 'hono'
import type { z } from 'zod'
import type { AppEnv } from '../app-env'

function parseJson(text: string): unknown {
  try {
    const parsed: unknown = JSON.parse(text)
    return parsed
  } catch {
    throw new AppError('VALIDATION_FAILED', [{ path: 'body', issue: 'invalid_json' }])
  }
}

export async function readBody<T extends z.ZodType>(
  c: Context<AppEnv>,
  schema: T,
  emptyAllowed = false,
): Promise<z.infer<T>> {
  const text = await c.req.text()
  if (emptyAllowed && text === '') return schema.parse({})
  return schema.parse(parseJson(text))
}
