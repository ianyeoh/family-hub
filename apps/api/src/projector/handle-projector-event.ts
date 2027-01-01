import { parseStreamEvent } from './parse-stream-event'
import { projectDocumentUpdate } from './project-document-update'
import type { ProjectorDependencies } from './projector-dependencies'

export async function handleProjectorEvent(
  event: unknown,
  deps: ProjectorDependencies,
): Promise<void> {
  for (const record of parseStreamEvent(event)) {
    await projectDocumentUpdate(record, deps)
  }
}
