import { REMOVED_CAR } from '../../../utils/closedRemoved'
import { closedDirectory } from '../../utils/closedDirectory'
import { CLOSED_MATCH } from '../../utils/closedMatch'
import { carsListResponse } from '../../utils/carsList'

/** `/autos-usados-uruguay/vendidos`: la misma lista sobre lo que dejó de ofrecerse. Son sólo usados. */
export default defineEventHandler(event =>
  closedDirectory(event, 'autos', {
    match: CLOSED_MATCH.autos,
    respond: (raw, source) => carsListResponse(event, { ...raw, estado: '' }, source),
    removed: REMOVED_CAR,
  })
)
