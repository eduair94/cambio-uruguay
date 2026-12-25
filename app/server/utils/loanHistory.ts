// What /historial-tasas-prestamos-uruguay draws: the readings of each lender, the BCU's caps month by month
// and the conditions that moved. The rates and the caps come from the backend (classes/loans/,
// classes/bcurates/); the conditions, from the weekly snapshot of the ranking (classes/loantiers/).
import { LoanTierSnapshotModel } from '../models/LoanTierSnapshot'
import { connectDb } from './db'
import { LENDERS } from '../../utils/loans'
import {
  RATE_HISTORY_SOURCES,
  rateSteps,
  type CapMonth,
  type ConditionChange,
  type LenderHistory,
  type RateReading,
} from '../../utils/rateHistory'

/** `/bcu-rates/history`, as much of it as the page needs. */
export interface CapEdition {
  vigenteDesde: string
  periodo: string
  rows: CapRow[]
  discountRows: CapRow[]
  source: { url: string }
}

interface CapRow {
  bracket: 'menor10kUI' | 'mayor10kUI'
  cortoPlazo: boolean
  media: number
}

/** Only the lenders of the catalogue, in its order: the page needs their name. */
export function lenderHistories(history: Record<string, RateReading[]>): LenderHistory[] {
  return LENDERS.flatMap(({ id, name }) => {
    const steps = rateSteps(history[id] ?? [])
    return steps.length ? [{ id, name, steps }] : []
  })
}

const COLUMNS = [true, false].flatMap(cortoPlazo =>
  (['menor10kUI', 'mayor10kUI'] as const).map(bracket => ({ bracket, cortoPlazo }))
)

/** Ley 18.212, art. 11: what may be added to the average, in percent. */
const MARKUPS = { own: 55, withheld: 30, payroll: 20 }

const capsOf = (rows: readonly CapRow[], markup: number): number[] =>
  COLUMNS.map(
    ({ bracket, cortoPlazo }) =>
      (rows.find(row => row.bracket === bracket && row.cortoPlazo === cortoPlazo)!.media *
        (100 + markup)) /
      100
  )

/**
 * The BCU overwrites its PDF every month: the address without a date only holds the newest table, and an
 * older one read from it has no link.
 */
const CURRENT_PDF = RATE_HISTORY_SOURCES[0]!.url

/** Oldest first, as the backend sends them. */
export const capMonths = (editions: readonly CapEdition[]): CapMonth[] =>
  editions.map(({ vigenteDesde, periodo, rows, discountRows, source: { url } }, i) => ({
    from: vigenteDesde,
    period: periodo,
    own: capsOf(rows, MARKUPS.own),
    withheld: capsOf(discountRows, MARKUPS.withheld),
    payroll: capsOf(discountRows, MARKUPS.payroll),
    source: url === CURRENT_PDF && i < editions.length - 1 ? null : url,
  }))

export async function loadConditionChanges(): Promise<ConditionChange[]> {
  await connectDb()
  const snapshot = await LoanTierSnapshotModel.findOne({ key: 'uy-personal-loans' })
    .select({ _id: 0, 'conditions.log': 1 })
    .lean<{ conditions?: { log?: ConditionChange[] } }>()
  return [...(snapshot?.conditions?.log ?? [])].reverse()
}
