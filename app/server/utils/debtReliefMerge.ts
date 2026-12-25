// Apply the backend's validated live usury caps to this app's verified debt-relief baseline.
//
// A plain merge: "take the live caps, with their quarter, if we have them, otherwise keep the
// baseline's". refiRates are static page content.
import { DEBT_RELIEF_BASELINE } from '../../utils/debtRelief'
import type { LiveDebtRelief, UsuryCap } from '../../utils/debtRelief'

export interface LiveDebtReliefResponse {
  usuryCaps: UsuryCap[]
  periodo?: string
  vigenteDesde?: string
  asOf: string | null
  updated: string[]
  sources: Array<{ label: string; url: string }>
}

export function baselineDebtRelief(): LiveDebtRelief {
  return {
    period: DEBT_RELIEF_BASELINE.period,
    usuryCaps: DEBT_RELIEF_BASELINE.usuryCaps.map(c => ({ ...c })),
    refiRates: DEBT_RELIEF_BASELINE.refiRates.map(r => ({ ...r })),
    asOf: null,
    updated: [],
    sources: [],
  }
}

export function applyDebtReliefOverrides(live: LiveDebtReliefResponse | null): LiveDebtRelief {
  const base = baselineDebtRelief()
  // Caps without their quarter come from the backend before 2026-12-24: nobody can tell which they are.
  if (!live?.updated?.length || !live.periodo || !live.vigenteDesde) return base
  const since = live.vigenteDesde.split('-').reverse().map(Number).join('/')
  return {
    ...base,
    period: `${live.periodo} (topes vigentes desde el ${since})`,
    usuryCaps: live.usuryCaps?.length ? live.usuryCaps : base.usuryCaps,
    asOf: live.asOf,
    updated: live.updated,
    sources: live.sources ?? [],
  }
}
