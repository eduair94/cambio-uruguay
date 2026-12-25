// The checked rates of the backend (GET {apiBaseServer}/loan-rates, classes/loans/) over this app's
// catalogues: the lender table of /prestamos-uruguay and the ranking of /mejores-prestamos-uruguay read
// the same figure for the same lender.
import { LENDERS, type PublishedRate, type RatedLender } from '../../utils/loans'
import {
  LENDER_TIERLIST,
  mergeLenderFacts,
  type LenderFactPatch,
  type LoanTierSnapshot,
} from '../../utils/loanTierlist'

export interface LoanRatesResponse {
  rates: Record<string, PublishedRate>
  /** The products for merging debts of the lenders that have one. */
  refinancing?: Record<string, PublishedRate>
  updatedAt: string
}

/**
 * Rate, amount and term are the ranking's, so both pages show one figure per lender. A lender without a
 * checked rate keeps the ranking's, unconfirmed on both.
 */
export function mergeLenders(
  rates?: LoanRatesResponse['rates'],
  patches?: readonly LenderFactPatch[]
): RatedLender[] {
  const facts = new Map(mergeLenderFacts(LENDER_TIERLIST, patches).map(fact => [fact.id, fact]))
  return LENDERS.map(seed => {
    const fact = facts.get(seed.id)
    const lender = {
      ...seed,
      maxAmount: fact?.maxAmountUyu ?? seed.maxAmount,
      maxTermMonths: fact?.maxTermMonths ?? seed.maxTermMonths,
    }
    const rate = rates?.[seed.id]
    if (rate) return { ...lender, teaPct: rate.teaPct, rate }
    const { teaPct, teaMaxPct = null } = fact ?? seed
    return { ...lender, teaPct, teaMaxPct }
  })
}

/** Only the rate moves: everything else in a weekly patch stays as it was read. */
export function withCheckedRates(
  patches: readonly LenderFactPatch[],
  rates: LoanRatesResponse['rates'] | undefined
): LenderFactPatch[] {
  const byId = new Map(patches.map(patch => [patch.id, patch]))
  for (const [id, { teaPct, teaMaxPct, plusVat, sourceUrl }] of Object.entries(rates ?? {})) {
    byId.set(id, {
      ...byId.get(id),
      id,
      teaPct,
      teaMaxPct,
      sourceUrl,
      ...(plusVat !== null && { ivaOnInterest: plusVat }),
    })
  }
  return [...byId.values()]
}

/** The ranking's data: the checked rates reach it even in a week without a snapshot. */
export function tierSnapshot(
  snapshot: LoanTierSnapshot | null,
  rates: LoanRatesResponse['rates'] | undefined
): LoanTierSnapshot | null {
  if (!snapshot && !rates) return null
  return {
    key: 'uy-personal-loans',
    asOf: '',
    model: '',
    changes: [],
    ...snapshot,
    patches: withCheckedRates(snapshot?.patches ?? [], rates),
    confirmed: Object.keys(rates ?? {}),
  }
}
