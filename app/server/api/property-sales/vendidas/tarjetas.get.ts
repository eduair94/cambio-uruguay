import { closedSalesModel } from '../../../utils/closedSales'
import { propertySaleCardsResponse } from '../../../utils/propertySaleCards'

/** Las tarjetas de la lista al costado del mapa de `/venta-viviendas-uruguay/vendidas`. */
export default defineEventHandler(event => propertySaleCardsResponse(event, closedSalesModel({})))
