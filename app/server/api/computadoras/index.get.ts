import { computerListResponse } from '../../utils/computerList'

/** El listado de `/computadoras-usadas-uruguay` (server/utils/computerList.ts). */
export default defineEventHandler(event =>
  computerListResponse(event, getQuery(event) as Record<string, unknown>)
)
