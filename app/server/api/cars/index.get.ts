import { carsListResponse } from '../../utils/carsList'

export default defineEventHandler(event =>
  carsListResponse(event, getQuery(event) as Record<string, unknown>)
)
