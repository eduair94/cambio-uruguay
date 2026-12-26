import type { PropertySalesMapResponse } from '../../../utils/propertySales'
import { propertySalesMapResponse } from '../../utils/propertySalesMapPins'

export default defineEventHandler((event): Promise<PropertySalesMapResponse> =>
  propertySalesMapResponse(event, getQuery(event) as Record<string, unknown>)
)
