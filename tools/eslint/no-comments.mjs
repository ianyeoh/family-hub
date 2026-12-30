const MESSAGE = 'Comments are not allowed. Rename, extract or write a test instead.'

export const noComments = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type !== 'Shebang') {
            context.report({ loc: comment.loc, message: MESSAGE })
          }
        }
      },
    }
  },
}
