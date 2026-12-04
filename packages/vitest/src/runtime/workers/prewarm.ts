import type { Environment } from '../../types/environment'
import type { WorkerGlobalState } from '../../types/worker'

export function prewarmModuleGraph(
  state: WorkerGlobalState,
  environment: Environment,
): Promise<void> {
  return state.rpc
    .prewarmModuleGraph(
      environment.viteEnvironment || environment.name,
      state.ctx.files.map((file) => file.filepath),
    )
    .catch(() => {})
}
