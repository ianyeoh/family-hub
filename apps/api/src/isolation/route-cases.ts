import { toBase64, changeUpdate, eventCreate, itemCreate } from '../testing/document-updates'
import type { RouteCase } from './route-case'
import { SEEDED_LIST_ID } from './two-households'

const SEEDED_MEMBER_ID = 'mem_01HZX3K9M2Q7R8S5T6V0W1XY2M'
const LIST_PATH = `/api/docs/${SEEDED_LIST_ID}/updates`
const STATE_PATH = `/api/docs/${SEEDED_LIST_ID}`
const CATCH_UP_PATH = `${LIST_PATH}?after=0`

export const ROUTE_CASES: RouteCase[] = [
  { method: 'GET', path: '/api/health', access: 'public' },
  { method: 'GET', path: '/api/session', access: 'user' },
  {
    method: 'GET',
    path: '/api/docs/cal',
    access: { permission: 'event:read' },
    foreignPath: STATE_PATH,
  },
  {
    method: 'GET',
    path: '/api/docs/cal/updates?after=0',
    access: { permission: 'event:read' },
    foreignPath: CATCH_UP_PATH,
  },
  {
    method: 'GET',
    path: STATE_PATH,
    access: { permission: 'list:read' },
    foreignPath: STATE_PATH,
  },
  {
    method: 'GET',
    path: CATCH_UP_PATH,
    access: { permission: 'list:read' },
    foreignPath: CATCH_UP_PATH,
  },
  {
    method: 'POST',
    path: '/api/docs/cal/updates',
    access: { permission: 'event:create' },
    body: { update: toBase64(changeUpdate('cal', SEEDED_MEMBER_ID, eventCreate()).update) },
    foreignPath: LIST_PATH,
  },
  {
    method: 'POST',
    path: LIST_PATH,
    access: { permission: 'list:edit' },
    body: {
      update: toBase64(changeUpdate(SEEDED_LIST_ID, SEEDED_MEMBER_ID, itemCreate()).update),
    },
    foreignPath: LIST_PATH,
  },
]
