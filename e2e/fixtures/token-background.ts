import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const TOKENS_PATH = join(import.meta.dirname, '../../packages/ui/src/tokens/tokens.css')
const BASE_BLOCK = /^:root\s*\{([^}]*)\}/m
const DARK_BLOCK = /\[data-theme="dark"\]\s*\{([^}]*)\}/
const BACKGROUND = /--bg:\s*#([0-9a-fA-F]{6})\s*;/
const HEX_RADIX = 16

function readBackground(block: RegExp): string {
  const css = readFileSync(TOKENS_PATH, 'utf8')
  const hex = BACKGROUND.exec(block.exec(css)?.[1] ?? '')?.[1]
  if (hex === undefined) throw new Error('--bg not found in tokens.css')
  const [red, green, blue] = [0, 2, 4].map((start) =>
    parseInt(hex.slice(start, start + 2), HEX_RADIX),
  )
  return `rgb(${String(red)}, ${String(green)}, ${String(blue)})`
}

export const LIGHT_BACKGROUND = readBackground(BASE_BLOCK)
export const DARK_BACKGROUND = readBackground(DARK_BLOCK)
