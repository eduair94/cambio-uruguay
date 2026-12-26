import { REMOVED_COMPUTER } from '../../../utils/closedRemoved'
import { closedDirectory } from '../../utils/closedDirectory'
import { CLOSED_MATCH } from '../../utils/closedMatch'
import { computerListResponse } from '../../utils/computerList'

/** `/computadoras-usadas-uruguay/vendidas`: la misma lista sobre lo que dejó de ofrecerse. */
export default defineEventHandler(event =>
  closedDirectory(event, 'computadoras', {
    match: CLOSED_MATCH.computadoras,
    respond: (raw, source) => computerListResponse(event, raw, source),
    removed: REMOVED_COMPUTER,
  })
)
