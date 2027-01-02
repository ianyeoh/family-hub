import { newId } from '../testing/new-id'
import { toBase64, changeUpdate, eventCreate, itemCreate } from '../testing/document-updates'
import type { RouteCase } from './route-case'
import { SEEDED_INVITE_ID, SEEDED_INVITE_TOKEN, SEEDED_LIST_ID } from './two-households'

const SEEDED_MEMBER_ID = 'mem_01HZX3K9M2Q7R8S5T6V0W1XY2M'
const INVITE_TOKEN_PATH = `/api/invites/${SEEDED_INVITE_TOKEN}`
const INVITE_PATH = `/api/invites/${SEEDED_INVITE_ID}`
const LIST_PATH = `/api/docs/${SEEDED_LIST_ID}/updates`
const STATE_PATH = `/api/docs/${SEEDED_LIST_ID}`
const CATCH_UP_PATH = `${LIST_PATH}?after=0`

export const ROUTE_CASES: RouteCase[] = [
  { method: 'GET', path: '/api/health', access: 'public' },
  { method: 'GET', path: '/api/session', access: 'user' },
  {
    method: 'POST',
    path: '/api/household',
    access: 'user',
    body: {
      name: 'Isolation home',
      homeTz: 'UTC',
      profile: { displayName: 'Sam', colour: '#2967bd' },
    },
  },
  { method: 'GET', path: '/api/household', access: { permission: 'household:read' } },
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
    path: `${INVITE_TOKEN_PATH}/join`,
    access: 'public',
    body: { username: 'isolation.join' },
    foreignPath: `${INVITE_TOKEN_PATH}/join`,
  },
  { method: 'GET', path: INVITE_TOKEN_PATH, access: 'public', foreignPath: INVITE_TOKEN_PATH },
  {
    method: 'POST',
    path: `${INVITE_TOKEN_PATH}/accept`,
    access: 'user',
    body: { profile: { displayName: 'Sam', colour: '#2967bd' } },
    foreignPath: `${INVITE_TOKEN_PATH}/accept`,
  },
  { method: 'POST', path: '/api/invites', access: { permission: 'member:invite' } },
  {
    method: 'DELETE',
    path: INVITE_PATH,
    access: { permission: 'member:invite' },
    foreignPath: INVITE_PATH,
    foreignCode: 'INVITE_NOT_FOUND',
  },
  {
    method: 'POST',
    path: '/api/docs/cal/updates',
    access: { permission: 'event:create' },
    body: () => ({
      update: toBase64(changeUpdate('cal', SEEDED_MEMBER_ID, eventCreate(newId('evt'))).update),
    }),
    foreignPath: LIST_PATH,
  },
  {
    method: 'POST',
    path: LIST_PATH,
    access: { permission: 'list:edit' },
    body: () => ({
      update: toBase64(
        changeUpdate(SEEDED_LIST_ID, SEEDED_MEMBER_ID, itemCreate(newId('itm'))).update,
      ),
    }),
    foreignPath: LIST_PATH,
  },
]
