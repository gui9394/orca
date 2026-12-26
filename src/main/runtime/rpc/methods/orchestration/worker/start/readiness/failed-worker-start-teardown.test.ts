import { describe, expect, it, vi } from 'vitest'
import type { OrcaRuntimeService } from '../../../../../../orca-runtime'
import { OrchestrationError } from '../../../../../../orchestration/orchestration-error'
import { createWorkerLaunchReceipt } from '../launch/worker-launch-preferences'
import type { WorkerEffect } from '../placement/worker-placement-topology'
import { tearDownFailedWorkerStart } from './failed-worker-start-teardown'

const closedChats = vi.hoisted((): string[] => [])
vi.mock('../../../../../../agent-session/lifecycle/structured-agent-session-close', () => ({
  closeStructuredAgentSessionChild: async (sessionId: string) => {
    closedChats.push(sessionId)
    return { stopped: true, closeAttempted: true }
  }
}))

function structuredSession(agent: 'kiro' | 'codex' = 'kiro') {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: teardown reads only identity.agent and identity.sessionId.
  return {
    identity: {
      agent,
      sessionId: 'kiro-chat-1'
    }
  } as never
}

function launch(effort: 'high') {
  return createWorkerLaunchReceipt({ agent: 'kiro', effort })
}

describe('failed Kiro worker start teardown', () => {
  it('removes only a worktree created by this start for its exact effort refusal', async () => {
    const removed: string[] = []
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: teardown calls only removeManagedWorktree on this double.
    const runtime = {
      removeManagedWorktree: async (selector: string) => {
        removed.push(selector)
        return {}
      }
    } as unknown as OrcaRuntimeService
    const effects: WorkerEffect[] = [
      { kind: 'worktree', action: 'created', id: 'created-worktree' },
      { kind: 'worktree', action: 'reused', id: 'reused-worktree' }
    ]
    const error = new OrchestrationError(
      'dispatch_preamble_undelivered',
      'The selected effort was refused.',
      {
        failureKind: 'providerRejected',
        failureDetail:
          'the selected model has no high reasoning effort. Choose another effort and send again'
      }
    )

    await tearDownFailedWorkerStart({
      runtime,
      structuredSession: structuredSession(),
      dispatchId: 'dispatch-1',
      error,
      effects,
      launch: launch('high')
    })

    expect(removed).toEqual(['id:created-worktree'])
  })

  it('does not remove a worktree for another providerRejected effort message', async () => {
    const removed: string[] = []
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: teardown calls only removeManagedWorktree on this double.
    const runtime = {
      removeManagedWorktree: async (selector: string) => {
        removed.push(selector)
        return {}
      }
    } as unknown as OrcaRuntimeService
    const error = new OrchestrationError('dispatch_preamble_undelivered', 'The provider is busy.', {
      failureKind: 'providerRejected',
      failureDetail: 'provider error: high load'
    })

    await tearDownFailedWorkerStart({
      runtime,
      structuredSession: structuredSession(),
      dispatchId: 'dispatch-2',
      error,
      effects: [{ kind: 'worktree', action: 'created', id: 'created-worktree' }],
      launch: launch('high')
    })

    expect(removed).toEqual([])
  })
})
