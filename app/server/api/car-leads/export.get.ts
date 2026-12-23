// Descargas de los leads de autos filtrados: CSV por aviso (por defecto), CSV por anunciante
// (`format=advertisers`) y libreta para el celular (`format=vcf`, sólo con aporte). Sin aporte los
// CSV bajan censurados. Ver server/utils/leadDeskRoutes.ts.
import type { CarLeadRow } from '../../../utils/propertyLeads'
import { CarContactModel } from '../../models/CarContact'
import { carLeadPipeline, parseCarLeadQuery } from '../../utils/carLeadQuery'
import { leadExportRoute } from '../../utils/leadDeskRoutes'
import { whatsappCell } from '../../utils/leadWhatsapp'

const ORIGIN_LABEL: Record<string, string> = {
  advert_text: 'texto del aviso',
  dealer_site: 'página de la automotora',
  ml_session: 'Mercado Libre',
  facebook: 'Facebook Marketplace',
}

const HEADER = [
  'marca',
  'modelo',
  'anio',
  'km',
  'precio',
  'moneda',
  'combustible',
  'carroceria',
  'vendedor',
  'automotora',
  'departamento',
  'barrio',
  'telefono',
  'censurado',
  'whatsapp',
  'pagaria_automotora_usd',
  'distancia_automotora',
  'dice_negociable',
  'origen',
  'fuente',
  'leido',
  'url',
] as const

export default leadExportRoute<CarLeadRow>(
  {
    model: CarContactModel,
    pipeline: (event, skip, limit) => carLeadPipeline(parseCarLeadQuery(event), skip, limit),
  },
  {
    file: 'autos',
    label: 'Autos',
    header: HEADER,
    cells: (row, phone, masked) => [
      row.brand,
      row.model,
      row.year,
      row.km,
      row.price,
      row.currency,
      row.fuel,
      row.bodyType,
      row.sellerType,
      row.dealerName,
      row.department,
      row.neighborhood,
      phone,
      masked,
      whatsappCell(row.whatsapp),
      row.dealerMid ?? '',
      row.dealerGap ?? '',
      row.saysNegotiable ? 'si' : 'no',
      ORIGIN_LABEL[row.origin] ?? row.origin,
      row.sourceName,
      row.observedAt,
      row.url,
    ],
    advertiser: row => ({
      phone: row.phone,
      name: row.dealerName,
      sellerType: row.sellerType,
      topic: row.brand || null,
      department: row.department,
      price: row.price,
      currency: row.currency,
      observedAt: row.observedAt,
      url: row.url,
      title: row.title || [row.brand, row.model, row.year].filter(Boolean).join(' ') || null,
      whatsapp: row.whatsapp,
    }),
  }
)
