export type TokenScopes = {
  base: Record<string, string>
  dark: Record<string, string>
  systemDark: Record<string, string>
  tablet: Record<string, string>
}

const DECLARATION = /(--[\w-]+):\s*([^;]+);/g
const BASE_BLOCK = /^:root\s*\{([^}]*)\}/m
const DARK_BLOCK = /\[data-theme="dark"\]\s*\{([^}]*)\}/
const SYSTEM_DARK_BLOCK =
  /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/
const TABLET_BLOCK =
  /@media \(pointer: coarse\) and \(min-width: 700px\)\s*\{\s*:root\s*\{([^}]*)\}/

function readDeclarations(block: string | undefined): Record<string, string> {
  const declarations: Record<string, string> = {}
  for (const [, name, value] of (block ?? '').matchAll(DECLARATION)) {
    if (name !== undefined && value !== undefined) declarations[name] = value.trim()
  }
  return declarations
}

export function parseTokenScopes(css: string): TokenScopes {
  return {
    base: readDeclarations(BASE_BLOCK.exec(css)?.[1]),
    dark: readDeclarations(DARK_BLOCK.exec(css)?.[1]),
    systemDark: readDeclarations(SYSTEM_DARK_BLOCK.exec(css)?.[1]),
    tablet: readDeclarations(TABLET_BLOCK.exec(css)?.[1]),
  }
}
