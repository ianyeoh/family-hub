import { createHash, randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { ulid } from 'ulid'
const hhA = `hh_${ulid()}`, hhB = `hh_${ulid()}`
const mk = () => `fhd_${randomBytes(32).toString('base64url')}`
const t = { a1: mk(), a2: mk(), a3: mk(), b1: mk(), r1: mk() }
const hh = { a1: hhA, a2: hhA, a3: hhA, b1: hhB, r1: hhA }
const map = Object.fromEntries(Object.entries(t).map(([k, v]) => [createHash('sha256').update(v.slice(4)).digest('hex'), hh[k]]))
writeFileSync(process.argv[2], JSON.stringify({ hhA, hhB, tokens: t, map }), { mode: 0o600 })
