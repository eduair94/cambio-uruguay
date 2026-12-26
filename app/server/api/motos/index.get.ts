import { motosListResponse } from '../../utils/motosList'

/** El listado de `/motos-usadas-uruguay` (server/utils/motosList.ts). */
export default defineEventHandler(event =>
  motosListResponse(event, getQuery(event) as Record<string, unknown>)
)
