import { REMOVED_LISTING } from '../../../../utils/closedRemoved'
import { PROPERTY_SALES_COLLATION } from '../../../../utils/propertySales'
import { propertySalesClosedRaw } from '../../../../utils/propertySalesQuery'
import { closedDirectory } from '../../../utils/closedDirectory'
import { CLOSED_MATCH } from '../../../utils/closedMatch'
import { propertySalesListResponse } from '../../../utils/propertySalesList'

/** `/venta-viviendas-uruguay/vendidas`: la misma lista sobre lo que dejó de ofrecerse. */
export default defineEventHandler(event =>
  closedDirectory(event, 'viviendas', {
    match: CLOSED_MATCH.viviendas,
    collation: PROPERTY_SALES_COLLATION,
    respond: (raw, source) => propertySalesListResponse(event, propertySalesClosedRaw(raw), source),
    removed: REMOVED_LISTING,
  })
)
