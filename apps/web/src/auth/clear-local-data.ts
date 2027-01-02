import { AppError } from '@family-hub/core'
import { DATABASE_NAME } from '../documents/family-hub-database'

const BLOCKED_DELETE_TIMEOUT_MS = 5000

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const request = indexedDB.deleteDatabase(name)
    request.onsuccess = (): void => {
      clearTimeout(timer)
      resolve()
    }
    request.onerror = (): void => {
      clearTimeout(timer)
      reject(request.error ?? new AppError('INTERNAL'))
    }
    request.onblocked = (): void => {
      timer ??= setTimeout(() => {
        reject(new AppError('INTERNAL'))
      }, BLOCKED_DELETE_TIMEOUT_MS)
    }
  })
}

export async function clearLocalData(): Promise<void> {
  const databases = await indexedDB.databases()
  if (databases.some((database) => database.name === DATABASE_NAME)) {
    await deleteDatabase(DATABASE_NAME)
  }
}
