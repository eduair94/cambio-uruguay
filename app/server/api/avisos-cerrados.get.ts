import { closedCopyModel } from '../models/ClosedCopies'
import { closedClauses, closedPace, withoutOnSale } from '../utils/closedDirectory'
import { CLOSED_MATCH } from '../utils/closedMatch'
import { connectDb } from '../utils/db'
import { CLOSED_PAGES, type ClosedHubItem, type ClosedHubResponse } from '../../utils/closedPages'
import { closedScopeOf } from '../../utils/closedScope'

/**
 * El índice `/avisos-vendidos-uruguay`: cuántos avisos muestra cada página de lo que ya no se ofrece,
 * cuántos se vendieron y en cuánto. Se cuenta con la misma consulta que usa la página.
 */
export default defineEventHandler(async (event): Promise<ClosedHubResponse> => {
  try {
    await connectDb()
    const now = Date.now()
    const items = await Promise.all(
      CLOSED_PAGES.map(async ({ key, rubro }): Promise<ClosedHubItem> => {
        const model = closedCopyModel(rubro)
        const match = {
          $and: [
            withoutOnSale(await CLOSED_MATCH[key]({})),
            ...closedClauses(closedScopeOf({}), now),
          ],
        }
        const [total, sold, pace] = await Promise.all([
          model.countDocuments(match).maxTimeMS(8_000),
          model
            .countDocuments({ $and: [...match.$and, { 'closed.state': 'sold' }] })
            .maxTimeMS(8_000),
          closedPace(model, match, now),
        ])
        return { key, total, sold, pace }
      })
    )
    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
    )
    return { status: 'ok', items }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return { status: 'unavailable', items: [] }
  }
})
