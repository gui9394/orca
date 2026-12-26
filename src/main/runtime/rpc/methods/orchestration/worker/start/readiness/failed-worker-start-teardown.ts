import { closeStructuredAgentSessionChild } from '../../../../../../agent-session/lifecycle/structured-agent-session-close'
import { OrchestrationError } from '../../../../../../orchestration/orchestration-error'
import type { OrcaRuntimeService } from '../../../../../../orca-runtime'
import {
  discardStructuredWorkerSession,
  releaseStructuredWorkerSession
} from '../../../structured-workers/orchestration-structured-worker-session'
import type {
  createStructuredWorkerSessionForWorktree,
  WorkerEffect
} from '../placement/worker-placement-topology'
import type { OrchestrationWorkerLaunchReceipt } from '../launch/worker-launch-preferences'
import { readPreambleRejectionData } from '../launch/worker-model-warning'

/** Keep refused tasks reachable with their worker custody until retry or release; other partial starts retire their surface. */
export async function tearDownFailedWorkerStart(args: {
  runtime: OrcaRuntimeService
  structuredSession: Awaited<ReturnType<typeof createStructuredWorkerSessionForWorktree>> | null
  dispatchId: string
  error: unknown
  effects?: WorkerEffect[]
  launch?: OrchestrationWorkerLaunchReceipt
}): Promise<void> {
  const { runtime, structuredSession } = args
  if (structuredSession) {
    if (
      args.error instanceof OrchestrationError &&
      args.error.code === 'dispatch_preamble_undelivered'
    ) {
      const launchEffort = args.launch?.effective?.effort
      const { failureKind, failureDetail } = readPreambleRejectionData(args.error.data)
      const launchOptionRejected =
        structuredSession.identity.agent === 'kiro' &&
        launchEffort !== null &&
        launchEffort !== undefined &&
        failureKind === 'providerRejected' &&
        failureDetail?.includes(`has no ${launchEffort} reasoning effort`) === true
      if (launchOptionRejected) {
        releaseStructuredWorkerSession(structuredSession.identity.sessionId, runtime)
        await discardStructuredWorkerSession(structuredSession.identity.sessionId, runtime)
        for (const effect of args.effects ?? []) {
          if (
            effect.kind !== 'worktree' ||
            !effect.id ||
            (effect.action !== 'created' && !effect.action?.startsWith('created_'))
          ) {
            continue
          }
          await runtime
            .removeManagedWorktree(`id:${effect.id}`, { force: true })
            .catch((error: unknown) => {
              console.warn(
                '[orchestration] failed to remove worker start worktree',
                effect.id,
                error
              )
            })
        }
        return
      }
      const stopped = await closeStructuredAgentSessionChild(structuredSession.identity.sessionId, {
        evictedBy: 'worker-start-failed',
        runtime,
        surface: null
      })
      if (!stopped.stopped) {
        console.warn(
          '[orchestration] failed worker is still attached',
          args.dispatchId,
          stopped.reason
        )
      }
      return
    }
    releaseStructuredWorkerSession(structuredSession.identity.sessionId, runtime)
    await discardStructuredWorkerSession(structuredSession.identity.sessionId, runtime)
  }
}
