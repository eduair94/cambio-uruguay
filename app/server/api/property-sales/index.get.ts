import type { PropertySalesResponse } from '../../../utils/propertySales'
import { propertySalesListResponse } from '../../utils/propertySalesList'

export default defineEventHandler((event): Promise<PropertySalesResponse> =>
  propertySalesListResponse(event, getQuery(event) as Record<string, unknown>)
)
