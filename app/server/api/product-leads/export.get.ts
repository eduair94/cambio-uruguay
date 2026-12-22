// Descargas de los leads de productos filtrados: CSV por aviso (por defecto), CSV por anunciante
// (`format=advertisers`) y libreta para el celular (`format=vcf`, sólo con aporte). Sin aporte los
// CSV bajan censurados. Ver server/utils/leadDeskRoutes.ts.
import type { ProductLeadRow } from '../../../utils/propertyLeads'
import { AdvertContactModel } from '../../models/AdvertContact'
import { leadExportRoute } from '../../utils/leadDeskRoutes'
import { whatsappCell } from '../../utils/leadWhatsapp'
import { parseProductLeadQuery, productLeadPipeline } from '../../utils/productLeadQuery'

const CONDITION = { new: 'nuevo', used: 'usado' } as const
const SELLER = { business: 'comercio', private: 'particular' } as const
const SOURCE = { facebook: 'Facebook Marketplace', mercadolibre: 'Mercado Libre' } as const

const HEADER = [
  'rubro',
  'titulo',
  'estado',
  'vendedor',
  'departamento',
  'lugar',
  'precio',
  'moneda',
  'telefono',
  'censurado',
  'whatsapp',
  'fuente',
  'leido',
  'url',
] as const

export default leadExportRoute<ProductLeadRow>(
  {
    model: AdvertContactModel,
    pipeline: (event, skip, limit) =>
      productLeadPipeline(parseProductLeadQuery(event), skip, limit),
  },
  {
    file: 'productos',
    label: 'Productos',
    header: HEADER,
    cells: (row, phone, masked) => [
      row.categoryLabel,
      row.title,
      row.condition ? CONDITION[row.condition] : '',
      row.sellerType ? SELLER[row.sellerType] : '',
      row.department,
      row.location,
      row.price,
      row.currency,
      phone,
      masked,
      whatsappCell(row.whatsapp),
      SOURCE[row.source] ?? row.source,
      row.observedAt,
      row.url,
    ],
    advertiser: row => ({
      phone: row.phone,
      name: null,
      sellerType: row.sellerType,
      topic: row.categoryLabel,
      department: row.department,
      price: row.price,
      currency: row.currency,
      observedAt: row.observedAt,
      url: row.url,
      title: row.title,
      whatsapp: row.whatsapp,
    }),
  }
)
