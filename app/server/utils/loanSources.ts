// What the loan pages publish from: the rates checked on each lender's own page (backend job
// currency-loans) and the weekly facts of the ranking (currency-loan-tiers). Both routes read them here,
// each one tolerant to its own failure, so the two pages never show two figures for one lender.
import { LoanTierSnapshotModel } from '../models/LoanTierSnapshot'
import { connectDb } from './db'
import type { LoanRatesResponse } from './loansMerge'
import type { LoanTierSnapshot } from '../../utils/loanTierlist'

async function weeklySnapshot(): Promise<LoanTierSnapshot | null> {
  await connectDb()
  return LoanTierSnapshotModel.findOne({ key: 'uy-personal-loans' })
    .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0, conditions: 0 })
    .lean<LoanTierSnapshot>()
}

export async function loadLoanSources(): Promise<{
  snapshot: LoanTierSnapshot | null
  checked: LoanRatesResponse | null
}> {
  const [snapshot, checked] = await Promise.all([
    weeklySnapshot().catch(() => null),
    $fetch<LoanRatesResponse>(`${useRuntimeConfig().apiBaseServer}/loan-rates`, {
      timeout: 4000,
    }).catch(() => null),
  ])
  return { snapshot, checked }
}
