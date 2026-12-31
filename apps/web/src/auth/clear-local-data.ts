const DATABASE_NAME = 'family-hub'

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name)
    request.onsuccess = (): void => {
      resolve()
    }
    request.onerror = (): void => {
      reject(request.error ?? new Error('Could not delete the local database'))
    }
    request.onblocked = (): void => {
      resolve()
    }
  })
}

export async function clearLocalData(): Promise<void> {
  const databases = await indexedDB.databases()
  if (databases.some((database) => database.name === DATABASE_NAME)) {
    await deleteDatabase(DATABASE_NAME)
  }
}
