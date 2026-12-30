import { messages } from './en'

type DottedPaths<Tree> = {
  [Name in keyof Tree & string]: Tree[Name] extends string
    ? Name
    : `${Name}.${DottedPaths<Tree[Name]>}`
}[keyof Tree & string]

export type MessageKey = DottedPaths<typeof messages>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function t(key: MessageKey): string {
  let node: unknown = messages
  for (const segment of key.split('.')) {
    node = isRecord(node) ? node[segment] : undefined
  }
  if (typeof node !== 'string') throw new Error(`Unknown message key: ${key}`)
  return node
}
