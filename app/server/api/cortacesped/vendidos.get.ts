import { REMOVED_LISTING } from '../../../utils/closedRemoved'
import { closedDirectory } from '../../utils/closedDirectory'
import { CLOSED_MATCH } from '../../utils/closedMatch'
import { cortacespedListResponse } from '../../utils/cortacespedList'

/** `/cortadoras-de-cesped-uruguay/vendidas`: la misma lista sobre lo que dejó de ofrecerse. */
export default defineEventHandler(event =>
  closedDirectory(event, 'cortadoras', {
    match: CLOSED_MATCH.cortadoras,
    respond: (raw, source) => cortacespedListResponse(event, raw, source),
    removed: REMOVED_LISTING,
  })
)
