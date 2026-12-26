import { cortacespedListResponse } from '../../utils/cortacespedList'

/** El listado de `/cortadoras-de-cesped-uruguay` (server/utils/cortacespedList.ts). */
export default defineEventHandler(event =>
  cortacespedListResponse(event, getQuery(event) as Record<string, unknown>)
)
