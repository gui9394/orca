import type { AcpUpdateNormalization } from './acp-update-normalization-dialect'

/** Model-selection opt-ins shared by dialects that write models by config id. */
export type AcpModelOptionsDialect = {
  /** The reported model can differ from execution until a native setter confirms it. */
  requiresModelWrite?: true
  /** Config id a model write targets while the session reports no model option yet. */
  modelConfigId?: string
  /** Rejects requested effort when the session reports no effort option. */
  refusesEffortWhenAbsent?: true
}

/** Dialect parts that shape what a session reports and which model writes it accepts. */
export type AcpSessionReportDialect = AcpUpdateNormalization & AcpModelOptionsDialect
