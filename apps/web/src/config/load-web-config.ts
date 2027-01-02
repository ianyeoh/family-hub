import { AppError, SIGN_IN_PROVIDERS } from '@family-hub/core'
import { z } from 'zod'

const HOST_PATTERN = /^[A-Za-z0-9.-]+$/

const optionalHost = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().regex(HOST_PATTERN).optional(),
)

const WebConfigSchema = z.object({
  apiBaseUrl: z.string(),
  cognitoUserPoolId: z.string().min(1),
  cognitoClientId: z.string().min(1),
  signInProviders: z
    .array(z.enum(SIGN_IN_PROVIDERS))
    .refine((list) => new Set(list).size === list.length),
  realtimeHttpHost: optionalHost,
  realtimeRealtimeHost: optionalHost,
})

export type WebConfig = z.infer<typeof WebConfigSchema>

const CONFIG_PATH = '/config.json'

export async function loadWebConfig(fetchConfig: typeof fetch): Promise<WebConfig> {
  const response = await fetchConfig(CONFIG_PATH)
  if (!response.ok) throw new AppError('SERVICE_UNAVAILABLE')
  const body: unknown = await response.json()
  const parsed = WebConfigSchema.safeParse(body)
  if (!parsed.success) {
    throw new AppError(
      'VALIDATION_FAILED',
      parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), issue: issue.message })),
    )
  }
  return parsed.data
}
