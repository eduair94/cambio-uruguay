// What the products for merging debts of /saldar-deudas-uruguay charge, by `rateId`
// (utils/debtRelief.ts). It fails when the backend does not answer: the page then keeps its reference
// figures, marked as unconfirmed.
import type { PublishedRate } from '../../utils/loans'
import type { LoanRatesResponse } from '../utils/loansMerge'
import { fetchBackend } from '../utils/fetchAcrossRestart'

export default defineCachedEventHandler(
  async (): Promise<Record<string, PublishedRate>> => {
    const url = `${useRuntimeConfig().apiBaseServer}/loan-rates`
    const { rates, refinancing } = await fetchBackend(
      timeout => $fetch<LoanRatesResponse>(url, { timeout, retry: 0 }),
      { timeoutsMs: [2500, 4000] }
    ).catch(() => {
      throw createError({ statusCode: 502, statusMessage: 'Sin respuesta del backend' })
    })
    return { ...rates, ...refinancing }
  },
  { maxAge: 60 * 30, name: 'refinancing-rates-v1', getKey: () => 'live' }
)
