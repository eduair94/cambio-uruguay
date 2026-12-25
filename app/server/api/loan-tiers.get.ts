// The weekly lender-fact snapshot for /mejores-prestamos-uruguay, with the checked rates over it.
//
// Returns null rather than an error when both sources are missing: the page carries its own seed
// catalogue and renders the full board without this. The snapshot only overlays fresher facts, so the
// worst outcome of this route failing is a board scored on the values a human last checked.
import { loadLoanSources } from '../utils/loanSources'
import { tierSnapshot } from '../utils/loansMerge'

export default defineEventHandler(async event => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=1800, s-maxage=1800, stale-while-revalidate=604800'
  )
  const { snapshot, checked } = await loadLoanSources()
  return tierSnapshot(snapshot, checked?.rates)
})
