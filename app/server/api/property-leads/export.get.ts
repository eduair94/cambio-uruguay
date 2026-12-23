// Descargas de los leads inmobiliarios filtrados: CSV por aviso (por defecto), CSV por anunciante
// (`format=advertisers`, una fila por teléfono) y libreta para el celular (`format=vcf`, sólo con
// aporte). Sin aporte los CSV bajan con los teléfonos censurados. Ver server/utils/leadDeskRoutes.ts.
import type { LeadRow } from '../../../utils/propertyLeads'
import { PropertyContactModel } from '../../models/PropertyContact'
import { leadExportRoute } from '../../utils/leadDeskRoutes'
import { whatsappCell } from '../../utils/leadWhatsapp'
import { leadPipeline, parseLeadQuery } from '../../utils/propertyLeadQuery'

const SALE_OR_RENT = { rent: 'alquiler', sale: 'venta' } as const
const ORIGIN_LABEL: Record<string, string> = {
  ui_whatsapp: 'whatsapp del aviso',
  ui_call: 'teléfono del aviso',
  page_json: 'respaldo del aviso',
  ml_session: 'Mercado Libre',
  facebook: 'Facebook Marketplace',
}

const HEADER = [
  'operacion',
  'telefono',
  'censurado',
  'whatsapp',
  'origen',
  'agencia',
  'anunciante',
  'titulo',
  'departamento',
  'barrio',
  'tipo',
  'dormitorios',
  'precio',
  'moneda',
  'leido',
  'url',
] as const

export default leadExportRoute<LeadRow>(
  {
    model: PropertyContactModel,
    pipeline: (event, skip, limit) => leadPipeline(parseLeadQuery(event), skip, limit),
  },
  {
    file: 'inmobiliarios',
    label: 'Inmobiliaria',
    header: HEADER,
    cells: (row, phone, masked) => [
      SALE_OR_RENT[row.operation] ?? row.operation,
      phone,
      masked,
      whatsappCell(row.whatsapp),
      ORIGIN_LABEL[row.origin] ?? row.origin,
      row.agency,
      row.sellerType,
      row.title,
      row.department,
      row.neighborhood,
      row.propertyType,
      row.bedrooms,
      row.price,
      row.currency,
      row.observedAt,
      row.url,
    ],
    advertiser: row => ({
      phone: row.phone,
      name: row.agency,
      sellerType: row.sellerType,
      topic: SALE_OR_RENT[row.operation] ?? row.operation,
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
