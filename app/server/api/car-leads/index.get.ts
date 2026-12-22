// Lista de contactos de AUTOS para leads B2B. Pública: el teléfono viaja censurado salvo aporte
// sin anuncios, igual que la mesa de viviendas.
import type { CarLeadRow } from '../../../utils/propertyLeads'
import { CarContactModel } from '../../models/CarContact'
import { carLeadPipeline, parseCarLeadQuery } from '../../utils/carLeadQuery'
import { leadListRoute } from '../../utils/leadDeskRoutes'

export default leadListRoute<CarLeadRow>({
  model: CarContactModel,
  pipeline: (event, skip, limit) => carLeadPipeline(parseCarLeadQuery(event), skip, limit),
})
