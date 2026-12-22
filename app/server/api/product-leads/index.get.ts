// Lista de contactos de PRODUCTOS para leads B2B. Pública: el teléfono viaja censurado salvo aporte
// sin anuncios, igual que las mesas de viviendas y autos. Ver docs/app/PRODUCT_LEADS.md.
import type { ProductLeadRow } from '../../../utils/propertyLeads'
import { AdvertContactModel } from '../../models/AdvertContact'
import { leadListRoute } from '../../utils/leadDeskRoutes'
import {
  parseProductLeadQuery,
  productLeadCategoriesPipeline,
  productLeadPipeline,
  readProductLeadCategories,
} from '../../utils/productLeadQuery'

export default leadListRoute<ProductLeadRow>(
  {
    model: AdvertContactModel,
    pipeline: (event, skip, limit) =>
      productLeadPipeline(parseProductLeadQuery(event), skip, limit),
  },
  async () => ({
    categories: readProductLeadCategories(
      await AdvertContactModel.aggregate(productLeadCategoriesPipeline() as any[]).exec()
    ),
  })
)
