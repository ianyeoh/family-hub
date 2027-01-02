import {
  openFamilyHubDatabase,
  OWNER_KEY,
  type LocalDataOwner,
} from '../documents/family-hub-database'
import { clearLocalData } from './clear-local-data'

const isSameOwner = (stored: LocalDataOwner | undefined, owner: LocalDataOwner): boolean =>
  stored?.householdId === owner.householdId && stored.memberId === owner.memberId

async function readOwner(): Promise<LocalDataOwner | undefined> {
  const db = await openFamilyHubDatabase(() => undefined)
  try {
    return (await db.get('meta', OWNER_KEY))?.owner
  } finally {
    db.close()
  }
}

async function writeOwner(owner: LocalDataOwner): Promise<void> {
  const db = await openFamilyHubDatabase(() => undefined)
  try {
    await db.put('meta', { key: OWNER_KEY, owner })
  } finally {
    db.close()
  }
}

export async function claimLocalData(owner: LocalDataOwner): Promise<void> {
  if (isSameOwner(await readOwner(), owner)) return
  await clearLocalData()
  await writeOwner(owner)
}
