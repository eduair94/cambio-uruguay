// Public loan-comparison data: catalogue + the rates checked on each lender's own page (pm2
// currency-loans), cached at the edge. With every source down it still answers the catalogue: the page
// must never render an empty comparison table.
import { loadLoanSources } from '../utils/loanSources'
import { mergeLenders } from '../utils/loansMerge'

export default defineCachedEventHandler(
  async () => {
    const { snapshot, checked } = await loadLoanSources()
    return {
      lenders: mergeLenders(checked?.rates, snapshot?.patches),
      updatedAt: checked?.updatedAt || null,
    }
  },
  { maxAge: 60 * 30, name: 'prestamos-v3', getKey: () => 'all' }
)
