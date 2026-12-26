import { closedDirectory } from '../../utils/closedDirectory'
import { cortacespedListResponse } from '../../utils/cortacespedList'
import {
  CORTACESPED_FRESH_DAYS_FALLBACK,
  cortacespedListMatch,
  cortacespedNormalizeQuery,
} from '../../../utils/cortacesped'

/** `/cortadoras-de-cesped-uruguay/vendidas`: la misma lista sobre lo que dejó de ofrecerse. */
export default defineEventHandler(event =>
  closedDirectory(event, 'cortadoras', {
    match: raw =>
      cortacespedListMatch(
        cortacespedNormalizeQuery(raw),
        new Date().toISOString().slice(0, 10),
        CORTACESPED_FRESH_DAYS_FALLBACK
      ),
    respond: (raw, source) => cortacespedListResponse(event, raw, source),
  })
)
