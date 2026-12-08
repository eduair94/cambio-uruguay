// Contrato de la vista de contactos inmobiliarios para leads B2B.
//
// El teléfono viaja CENSURADO salvo que la sesión tenga el aporte sin anuncios (o sea del equipo):
// la página es pública, se comparte, y el número completo es lo que se paga.
export const LEAD_ORIGINS = ['ui_whatsapp', 'ui_call', 'page_json'] as const
export type LeadOrigin = (typeof LEAD_ORIGINS)[number]

export const LEAD_OPERATIONS = ['rent', 'sale'] as const
export type LeadOperation = (typeof LEAD_OPERATIONS)[number]

export const LEAD_SORTS = ['observedAt', 'price', 'agency', 'department'] as const
export type LeadSort = (typeof LEAD_SORTS)[number]

export const LEAD_PAGE_MAX = 100
export const LEAD_EXPORT_MAX = 5000

export interface LeadRow {
  id: string
  listingId: string
  phone: string
  masked: boolean
  origin: LeadOrigin
  operation: LeadOperation
  sellerType: string | null
  agency: string | null
  title: string | null
  department: string | null
  neighborhood: string | null
  propertyType: string | null
  bedrooms: number | null
  price: number | null
  currency: string | null
  observedAt: string
  url: string
  propertyKey: string | null
}

/**
 * `+598 97 090 772` → `+598 97 *** 772`: se ve de dónde es y con qué termina, que es lo que deja
 * reconocer el número si ya lo tenés, y no se puede marcar.
 */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  const national = digits.startsWith('598') ? digits.slice(3) : digits
  if (national.length < 6) return '***'
  const head = national.slice(0, 2)
  const tail = national.slice(-3)
  return `+598 ${head} *** ${tail}`
}

/** Un `q` libre se usa como regex: se escapa para que un punto o un paréntesis no rompan la consulta. */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
