import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const TOKENS_PATH = join(import.meta.dirname, '../../packages/ui/src/tokens/tokens.css')
const MEMBER_BASE = /--member-([a-z]+):/g
const CHIP_FONT = '14px'
const CHIP_INITIAL = '22px'
const BAR = '4px'

export const THEMES = ['light', 'dark'] as const
export type Theme = (typeof THEMES)[number]

export function memberColourNames(): string[] {
  const css = readFileSync(TOKENS_PATH, 'utf8')
  return [...new Set([...css.matchAll(MEMBER_BASE)].map((match) => match[1] ?? ''))]
}

function chip(name: string): string {
  return `<li data-chip="${name}" style="display:inline-flex;align-items:stretch;gap:6px;font-size:${CHIP_FONT};color:var(--ink)">
<span style="width:${BAR};border-radius:9999px;background:var(--member-${name})"></span>
<span style="width:${CHIP_INITIAL};height:${CHIP_INITIAL};border-radius:9999px;display:inline-flex;align-items:center;justify-content:center;background:var(--member-${name}-soft);color:var(--member-${name}-ink);font-weight:600">${name.charAt(0).toUpperCase()}</span>
<span style="align-self:center">${name}</span></li>`
}

export function memberChipSheet(theme: Theme): string {
  const css = readFileSync(TOKENS_PATH, 'utf8')
  const chips = memberColourNames().map(chip).join('')
  return `<!doctype html><html data-theme="${theme}"><head><style>${css}
body{margin:0;padding:16px;background:var(--bg);font-family:system-ui,sans-serif}
ul{list-style:none;margin:0;padding:0;display:flex;gap:20px;flex-wrap:wrap}</style></head>
<body><ul>${chips}</ul></body></html>`
}
