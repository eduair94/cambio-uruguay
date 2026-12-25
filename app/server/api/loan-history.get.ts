// The history of the lenders' rates and of the usury caps for /historial-tasas-prestamos-uruguay.
//
// It fails when the backend does not answer: the page then says it could not load, and the last good
// answer is served meanwhile. An empty history would read as «nothing changed».
import {
  capMonths,
  lenderHistories,
  loadConditionChanges,
  type CapEdition,
} from '../utils/loanHistory'
import type { LoanHistory, RateReading } from '../../utils/rateHistory'

export default defineCachedEventHandler(
  async (): Promise<LoanHistory> => {
    const base = useRuntimeConfig().apiBaseServer
    const [rates, editions, conditions] = await Promise.all([
      $fetch<{ history: Record<string, RateReading[]> }>(`${base}/loan-rates`, { timeout: 8000 }),
      $fetch<CapEdition[]>(`${base}/bcu-rates/history`, { timeout: 8000 }),
      loadConditionChanges().catch(() => null),
    ])
    return {
      lenders: lenderHistories(rates.history),
      caps: capMonths(editions),
      conditions,
    }
  },
  { maxAge: 60 * 30, staleMaxAge: 60 * 60 * 24 * 7, name: 'loan-history-v1', getKey: () => 'live' }
)
