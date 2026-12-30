const ALL_QUOTES = `"'\``

export const SYNTAXES = {
  css: { lines: [], blocks: [['/*', '*/']], quotes: `"'`, escapes: true, markerAt: 'any' },
  json: {
    lines: ['//'],
    blocks: [['/*', '*/']],
    quotes: ALL_QUOTES,
    escapes: true,
    markerAt: 'any',
  },
  hash: {
    lines: ['#'],
    blocks: [],
    quotes: ALL_QUOTES,
    escapes: true,
    markerAt: 'boundary',
    shebang: true,
  },
  shell: {
    lines: ['#'],
    blocks: [],
    quotes: ALL_QUOTES,
    escapes: true,
    markerAt: 'shell',
    shebang: true,
  },
  ini: { lines: ['#', ';'], blocks: [], quotes: '', escapes: false, markerAt: 'start' },
  sql: {
    lines: ['--'],
    blocks: [['/*', '*/']],
    quotes: ALL_QUOTES,
    escapes: false,
    markerAt: 'any',
  },
  html: { lines: [], blocks: [['<!--', '-->']], quotes: '', escapes: false, markerAt: 'any' },
}

const WORD_CHARACTER = /[A-Za-z0-9]/

const isLineStart = (text, index) =>
  /^[ \t]*$/.test(text.slice(text.lastIndexOf('\n', index - 1) + 1, index))

const isMarkerAllowed = (text, index, markerAt) => {
  if (markerAt === 'start') return isLineStart(text, index)
  if (markerAt === 'boundary') return index === 0 || /\s/.test(text[index - 1])
  if (markerAt === 'shell') return index === 0 || /[\s;(]/.test(text[index - 1])
  return true
}

const endOfLine = (text, index) => {
  const newline = text.indexOf('\n', index)
  return newline === -1 ? text.length : newline
}

const blockEnd = (text, index, [open, close]) => {
  const closeIndex = text.indexOf(close, index + open.length)
  return closeIndex === -1 ? text.length : closeIndex + close.length
}

const commentEnd = (text, index, syntax) => {
  const block = syntax.blocks.find(([open]) => text.startsWith(open, index))
  if (block) return blockEnd(text, index, block)
  const isLine = syntax.lines.some((marker) => text.startsWith(marker, index))
  return isLine && isMarkerAllowed(text, index, syntax.markerAt) ? endOfLine(text, index) : index
}

const opensString = (text, index, syntax) =>
  syntax.quotes.includes(text[index]) && !(index > 0 && WORD_CHARACTER.test(text[index - 1]))

const stringEnd = (text, index, syntax) => {
  let cursor = index + 1
  while (cursor < text.length && text[cursor] !== '\n') {
    if (text[cursor] === text[index]) return cursor + 1
    cursor += syntax.escapes && text[cursor] === '\\' ? 2 : 1
  }
  return cursor
}

const BYTE_ORDER_MARK = '\uFEFF'

const startIndex = (text, syntax) => {
  const start = text.startsWith(BYTE_ORDER_MARK) ? 1 : 0
  return syntax.shebang && text.startsWith('#!', start) ? endOfLine(text, start) : start
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length

export const findComments = (text, syntaxName) => {
  const syntax = SYNTAXES[syntaxName]
  const comments = []
  let index = startIndex(text, syntax)
  while (index < text.length) {
    const end = commentEnd(text, index, syntax)
    if (end > index) comments.push({ line: lineOf(text, index), text: text.slice(index, end) })
    if (end > index) index = end
    else index = opensString(text, index, syntax) ? stringEnd(text, index, syntax) : index + 1
  }
  return comments
}
