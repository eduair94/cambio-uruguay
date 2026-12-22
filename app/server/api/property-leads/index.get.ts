// Lista de contactos inmobiliarios para leads B2B. Pública y compartible: el teléfono viaja
// censurado salvo el plan Completo o la muestra gratis (utils/propertyLeadAccess.ts, presentLeadRow).
import type { LeadRow } from '../../../utils/propertyLeads'
import { PropertyContactModel } from '../../models/PropertyContact'
import { leadListRoute } from '../../utils/leadDeskRoutes'
import { leadPipeline, parseLeadQuery } from '../../utils/propertyLeadQuery'

export default leadListRoute<LeadRow>({
  model: PropertyContactModel,
  pipeline: (event, skip, limit) => leadPipeline(parseLeadQuery(event), skip, limit),
})
