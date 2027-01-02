import type { DbContext } from '../src/index'

export interface BatchWatch {
  sizes: number[]
  stop: () => void
}

export function watchBatches(ctx: DbContext, dropFrom: number | null): BatchWatch {
  const sizes: number[] = []
  let dropped = false
  const name = `watch-${String(Math.random())}`
  ctx.client.middlewareStack.add(
    (next, context) =>
      async (args): ReturnType<typeof next> => {
        const { input } = args
        if (context.commandName !== 'BatchWriteItemCommand' || !('RequestItems' in input)) {
          return await next(args)
        }
        const table = Object.keys(input.RequestItems ?? {})[0] ?? ''
        const found = input.RequestItems?.[table]
        const requests = Array.isArray(found) ? found : []
        sizes.push(requests.length)
        if (dropFrom === null || dropped) return await next(args)
        dropped = true
        const kept = requests.slice(0, dropFrom)
        const rest = requests.slice(dropFrom)
        const result = await next({ ...args, input: { ...input, RequestItems: { [table]: kept } } })
        return {
          ...result,
          output: { ...result.output, UnprocessedItems: { [table]: rest } },
        }
      },
    { step: 'initialize', name },
  )
  return { sizes, stop: () => ctx.client.middlewareStack.remove(name) }
}
