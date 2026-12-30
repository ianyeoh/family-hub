import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findComments } from './find-comments.mjs'

test('finds a block comment in css', () => {
  const css = 'a {\n  color: red; /* note */\n}\n'
  assert.deepEqual(findComments(css, 'css'), [{ line: 2, text: '/* note */' }])
})

test('ignores a comment marker inside a css string', () => {
  const css = 'a::after { content: "/* not a comment */"; }\n'
  assert.deepEqual(findComments(css, 'css'), [])
})

test('finds a line comment in json', () => {
  const json = '{\n  "a": 1 // note\n}\n'
  assert.deepEqual(findComments(json, 'json'), [{ line: 2, text: '// note' }])
})

test('finds a hash comment in yaml', () => {
  const yaml = 'name: ci\n# note\non: push\n'
  assert.deepEqual(findComments(yaml, 'hash'), [{ line: 2, text: '# note' }])
})

test('ignores a hash inside a quoted yaml value', () => {
  const yaml = 'color: \'#fff\'\nlabel: "a # b"\nurl: http://x/#anchor\n'
  assert.deepEqual(findComments(yaml, 'hash'), [])
})

test('finds a hash comment on line 2 of a shell script', () => {
  const script = '#!/bin/sh\n# note\necho ok\n'
  assert.deepEqual(findComments(script, 'hash'), [{ line: 2, text: '# note' }])
})

test('ignores a shebang on line 1', () => {
  assert.deepEqual(findComments('#!/usr/bin/env sh\necho ok\n', 'hash'), [])
})

test('finds a double dash comment in sql', () => {
  const sql = 'select 1; -- note\n'
  assert.deepEqual(findComments(sql, 'sql'), [{ line: 1, text: '-- note' }])
})

test('ignores a double dash inside a sql string', () => {
  assert.deepEqual(findComments("select '--' as dashes;\n", 'sql'), [])
})

test('finds a block comment in html', () => {
  const html = '<p>a</p>\n<!-- note -->\n'
  assert.deepEqual(findComments(html, 'html'), [{ line: 2, text: '<!-- note -->' }])
})

test('finds a semicolon comment at the start of an ini line', () => {
  const ini = 'root = true\n; note\n[*]\n'
  assert.deepEqual(findComments(ini, 'ini'), [{ line: 2, text: '; note' }])
})

test('ignores a hash after a value in an ini line', () => {
  assert.deepEqual(findComments('color = #fff\n', 'ini'), [])
})

test('reports a multi-line block comment once at its first line', () => {
  const css = 'a {}\n/* one\ntwo */\nb {}\n'
  assert.deepEqual(findComments(css, 'css'), [{ line: 2, text: '/* one\ntwo */' }])
})

test('finds a shell comment right after a semicolon', () => {
  assert.deepEqual(findComments('ls;# c\n', 'shell'), [{ line: 1, text: '# c' }])
})

test('finds a shell comment right after an opening parenthesis', () => {
  assert.deepEqual(findComments('(# c\n)\n', 'shell'), [{ line: 1, text: '# c' }])
})

test('ignores a hash after a semicolon in yaml', () => {
  assert.deepEqual(findComments('a: b;#c\n', 'hash'), [])
})

test('ignores a shebang after a byte order mark', () => {
  assert.deepEqual(findComments('\uFEFF#!/bin/sh\necho ok\n', 'shell'), [])
})
