const GROUP_SIZE = 25

export async function inGroups<T>(items: T[], run: (item: T) => Promise<void>): Promise<void> {
  for (let start = 0; start < items.length; start += GROUP_SIZE) {
    await Promise.all(items.slice(start, start + GROUP_SIZE).map(run))
  }
}
