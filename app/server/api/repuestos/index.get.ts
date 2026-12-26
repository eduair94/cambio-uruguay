import { carPartsListResponse } from '../../utils/carPartsList'

/** El listado de `/repuestos-de-autos-uruguay` (server/utils/carPartsList.ts). */
export default defineEventHandler(event =>
  carPartsListResponse(event, getQuery(event) as Record<string, unknown>)
)
