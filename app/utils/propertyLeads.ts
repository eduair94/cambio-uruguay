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

/**
 * ¿El teléfono tiene WhatsApp? (`currency-wa-check`, docs/app/CONTACTOS_WHATSAPP.md). El filtro
 * `wa` de las dos mesas: `unknown` = todavía sin consultar o sin veredicto.
 */
export const WA_FILTERS = ['yes', 'no', 'unknown'] as const
export type WaFilter = (typeof WA_FILTERS)[number]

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
  /** true/false según el checker; null = sin consultar todavía. */
  whatsapp: boolean | null
  whatsappCheckedAt: string | null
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

// --- Autos ------------------------------------------------------------------------------------
// El mismo escritorio para los teléfonos de autos: los escribe `sync_autos` (texto del aviso y
// páginas de automotora) y `sync_ml_contacts` (sesión del dueño en Mercado Libre). Vencen a los 21
// días, igual que en la ficha.
export const CAR_LEAD_ORIGINS = ['advert_text', 'dealer_site', 'ml_session'] as const
export type CarLeadOrigin = (typeof CAR_LEAD_ORIGINS)[number]

export const CAR_LEAD_SORTS = ['observedAt', 'price', 'year', 'km', 'brand'] as const
export type CarLeadSort = (typeof CAR_LEAD_SORTS)[number]

export const CAR_CONTACT_FRESH_DAYS = 21
export const CAR_LEAD_PAGE_MAX = 100
export const CAR_LEAD_EXPORT_MAX = 5000

export interface CarLeadRow {
  id: string
  listingId: string
  phone: string
  masked: boolean
  origin: CarLeadOrigin
  sellerType: string | null
  dealerName: string | null
  source: string
  sourceName: string
  brand: string
  model: string
  title: string
  year: number | null
  km: number | null
  price: number
  currency: string
  fuel: string | null
  bodyType: string | null
  department: string | null
  neighborhood: string | null
  observedAt: string
  url: string
  whatsapp: boolean | null
  whatsappCheckedAt: string | null
}
