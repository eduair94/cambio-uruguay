import { propertySalesClosedRaw } from '../../../../utils/propertySalesQuery'
import { closedSalesModel } from '../../../utils/closedSales'
import { propertySalesMapResponse } from '../../../utils/propertySalesMapPins'

/** Los puntos de `/venta-viviendas-uruguay/vendidas`. */
export default defineEventHandler(event => {
  const raw = getQuery(event) as Record<string, unknown>
  return propertySalesMapResponse(event, propertySalesClosedRaw(raw), closedSalesModel(raw))
})
