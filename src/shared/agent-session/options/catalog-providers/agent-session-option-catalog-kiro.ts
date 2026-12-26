import type { AgentSessionOptionCatalog, CatalogOption } from './agent-session-option-catalog-types'
import { agentChoiceCliApply } from '../../../agent-launch/choices/agent-choice-cli-apply'

// Kiro's V3 ACP ignores launch flags, so chat sets model and effort with session config writes.
// Terminal launches pass them to `kiro-cli chat`, which takes any account model id.
const KIRO_EFFORT_CHOICES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'xhigh', label: 'Extra high' },
  { value: 'max', label: 'Max' }
]

const isKiroEffortLevel = (value: string): boolean =>
  KIRO_EFFORT_CHOICES.some((choice) => choice.value === value)

const kiroEffort: CatalogOption = {
  id: 'effort',
  label: 'Reasoning effort',
  category: 'thought_level',
  kind: { type: 'select', choices: KIRO_EFFORT_CHOICES, defaultValue: '' },
  apply: agentChoiceCliApply(
    'kiro',
    [
      {
        kind: 'value',
        names: ['--effort'],
        lift: 'separate-and-long-equals',
        recognizes: isKiroEffortLevel
      }
    ],
    '--effort'
  )
}

export const KIRO_LAUNCH_OPTION_CATALOG: AgentSessionOptionCatalog = {
  supportsWorkerLaunchPreferences: true,
  models: [],
  modelApply: agentChoiceCliApply(
    'kiro',
    [{ kind: 'value', names: ['--model'], lift: 'separate-and-long-equals' }],
    '--model'
  ),
  unknownModelOptions: [kiroEffort]
}
