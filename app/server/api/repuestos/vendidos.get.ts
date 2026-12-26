import { carPartsClosedRaw } from '../../../utils/carPartsDirectory'
import { carPartsListResponse } from '../../utils/carPartsList'
import { REMOVED_LISTING } from '../../../utils/closedRemoved'
import { closedDirectory } from '../../utils/closedDirectory'
import { CLOSED_MATCH } from '../../utils/closedMatch'

/** `/repuestos-de-autos-uruguay/vendidos`: la misma lista sobre lo que dejó de ofrecerse. */
export default defineEventHandler(event =>
  closedDirectory(event, 'repuestos', {
    match: CLOSED_MATCH.repuestos,
    respond: (raw, source) => carPartsListResponse(event, carPartsClosedRaw(raw), source),
    removed: REMOVED_LISTING,
  })
)
