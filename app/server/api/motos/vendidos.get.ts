import { REMOVED_MOTO } from '../../../utils/closedRemoved'
import { closedDirectory } from '../../utils/closedDirectory'
import { CLOSED_MATCH } from '../../utils/closedMatch'
import { motosListResponse } from '../../utils/motosList'

/** `/motos-usadas-uruguay/vendidas`: la misma lista sobre lo que dejó de ofrecerse. */
export default defineEventHandler(event =>
  closedDirectory(event, 'motos', {
    match: CLOSED_MATCH.motos,
    respond: (raw, source) => motosListResponse(event, raw, source),
    removed: REMOVED_MOTO,
  })
)
