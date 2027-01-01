export function samePath(registered: string, requested: string): boolean {
  const left = registered.split('/')
  const right = (requested.split('?')[0] ?? '').split('/')
  return (
    left.length === right.length &&
    left.every((segment, index) => segment.startsWith(':') || segment === right[index])
  )
}
