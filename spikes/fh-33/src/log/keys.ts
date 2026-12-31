import { DOC_ID, HOUSEHOLD_PK } from './config.ts'

const pad = (value: number, width: number) => String(value).padStart(width, '0')

export const pk = HOUSEHOLD_PK
export const docKey = { pk, sk: `DOC#${DOC_ID}` }
export const updateSk = (seq: number) => `UPD#${DOC_ID}#${pad(seq, 12)}`
export const updatePrefix = `UPD#${DOC_ID}#`
export const rangeSk = (client: number, clock: number) => `YR#${DOC_ID}#${pad(client, 12)}#${pad(clock, 12)}`
export const rangePrefix = (client: number) => `YR#${DOC_ID}#${pad(client, 12)}#`
export const snapshotSk = (seq: number, chunk: number) => `SNAP#${DOC_ID}#${pad(seq, 12)}#${pad(chunk, 3)}`
export const snapshotPrefix = (seq: number) => `SNAP#${DOC_ID}#${pad(seq, 12)}#`
