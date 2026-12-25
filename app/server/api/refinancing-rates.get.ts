// What the products for merging debts of /saldar-deudas-uruguay charge, by `rateId`
// (utils/debtRelief.ts). It fails when the backend does not answer: the page then keeps its reference
// figures, marked as unconfirmed.
import type { PublishedRate } from '../../utils/loans'
import type { LoanRatesResponse } from '../utils/loansMerge'

export default defineCachedEventHandler(
  async (): Promise<Record<string, PublishedRate>> => {
    const { rates, refinancing } = await $fetch<LoanRatesResponse>(
      `${useRuntimeConfig().apiBaseServer}/loan-rates`,
      { timeout: 4000 }
    )
    return { ...rates, ...refinancing }
  },
  { maxAge: 60 * 30, name: 'refinancing-rates-v1', getKey: () => 'live' }
)
