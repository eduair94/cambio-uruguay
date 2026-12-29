// Contrato de la vista de contactos inmobiliarios para leads B2B.
//
// El teléfono viaja CENSURADO salvo que la sesión tenga el aporte sin anuncios (o sea del equipo):
// la página es pública, se comparte, y el número completo es lo que se paga.
/** El número que el vendedor escribió en su aviso de Marketplace (server/utils/facebookLeads.ts). */
export const FACEBOOK_LEAD_ORIGIN = 'facebook'

export const LEAD_ORIGINS = [
  'ui_whatsapp',
  'ui_call',
  'page_json',
  'ml_session',
  FACEBOOK_LEAD_ORIGIN,
] as const
export type LeadOrigin = (typeof LEAD_ORIGINS)[number]

export const LEAD_OPERATIONS = ['rent', 'sale'] as const
export type LeadOperation = (typeof LEAD_OPERATIONS)[number]

export const LEAD_SORTS = ['observedAt', 'price', 'agency', 'department'] as const
export type LeadSort = (typeof LEAD_SORTS)[number]

export const LEAD_PAGE_MAX = 100

/**
 * Cuánto baja una descarga y cuántas por hora, de todas las mesas: el plan Empresa (aporte de
 * AD_FREE_EMPRESA_MIN en doce meses, utils/adFree.ts) baja cuatro veces más, más seguido.
 */
export const LEAD_EXPORT_LIMITS = {
  standard: { rows: 5000, perHour: 10 },
  empresa: { rows: 20000, perHour: 50 },
} as const

export function leadExportLimits(tier: string | null | undefined): {
  rows: number
  perHour: number
} {
  return tier === 'empresa' ? LEAD_EXPORT_LIMITS.empresa : LEAD_EXPORT_LIMITS.standard
}

/**
 * ¿El teléfono tiene WhatsApp? (`currency-wa-check`, docs/app/CONTACTOS_WHATSAPP.md). El filtro
 * `wa` de las mesas: `unknown` = todavía sin consultar o sin veredicto.
 */
export const WA_FILTERS = ['yes', 'no', 'unknown'] as const
export type WaFilter = (typeof WA_FILTERS)[number]

/** Las mesas: la página de cada una y los filtros que entiende su API (y su URL). */
export const LEAD_VERTICALS = ['viviendas', 'autos', 'productos'] as const
export type LeadVertical = (typeof LEAD_VERTICALS)[number]
export const LEAD_DESK_PATH: Record<LeadVertical, string> = {
  viviendas: '/contactos-inmobiliarios-uruguay',
  autos: '/contactos-autos-uruguay',
  productos: '/contactos-productos-uruguay',
}
export const LEAD_FILTER_KEYS: Record<LeadVertical, readonly string[]> = {
  viviendas: [
    'q',
    'operation',
    'department',
    'neighborhood',
    'propertyType',
    'bedrooms',
    'priceMin',
    'priceMax',
    'currency',
    'agency',
    'sellerType',
    'origin',
    'days',
    'wa',
  ],
  autos: [
    'q',
    'brand',
    'model',
    'yearMin',
    'yearMax',
    'kmMax',
    'priceMin',
    'priceMax',
    'currency',
    'fuel',
    'bodyType',
    'sellerType',
    'agency',
    'department',
    'origin',
    'days',
    'wa',
    'fit',
    'negotiable',
  ],
  productos: [
    'q',
    'category',
    'condition',
    'sellerType',
    'department',
    'source',
    'priceMin',
    'priceMax',
    'currency',
    'days',
    'wa',
  ],
}

/** Los filtros que llevan varias opciones separadas por coma son más largos que los demás. */
const LEAD_LIST_FILTERS = new Set(['category', 'condition', 'sellerType', 'department', 'source'])
export function leadFilterMax(key: string): number {
  return LEAD_LIST_FILTERS.has(key) ? 300 : 80
}

export const LEAD_DEPARTMENTS = [
  'Montevideo',
  'Canelones',
  'Maldonado',
  'Rocha',
  'Colonia',
  'San José',
  'Flores',
  'Florida',
  'Lavalleja',
  'Durazno',
  'Soriano',
  'Río Negro',
  'Paysandú',
  'Salto',
  'Artigas',
  'Rivera',
  'Tacuarembó',
  'Cerro Largo',
  'Treinta y Tres',
] as const

/**
 * El enlace a una mesa ya filtrada (los directorios y fichas la enlazan con su propio contexto:
 * «inmobiliarias de Montevideo», «automotoras que venden Toyota»). Las claves que la mesa no
 * entiende se descartan, y el orden es fijo para que el mismo filtro dé siempre la misma URL.
 */
export function leadDeskLink(
  vertical: LeadVertical,
  filters: Record<string, string | number | null | undefined> = {}
): string {
  const query = new URLSearchParams()
  for (const key of LEAD_FILTER_KEYS[vertical]) {
    const value = filters[key]
    if (value !== undefined && value !== null && String(value).trim() !== '')
      query.set(key, String(value).trim())
  }
  const search = query.toString()
  return search ? `${LEAD_DESK_PATH[vertical]}?${search}` : LEAD_DESK_PATH[vertical]
}

/** Las descargas: por aviso, por anunciante (una fila por teléfono) y la libreta para el celular. */
export const LEAD_EXPORT_FORMATS = ['csv', 'advertisers', 'vcf'] as const
export type LeadExportFormat = (typeof LEAD_EXPORT_FORMATS)[number]

/** Lo que devuelve `/api/leads/summary`: conteos, nunca un teléfono. */
export interface LeadSummary {
  vertical: LeadVertical
  total: number
  recent: number
  whatsapp: number
  generatedAt: string
}

export interface LeadRow {
  id: string
  listingId: string
  phone: string
  masked: boolean
  /** One number in LEAD_SAMPLE_ONE_IN shows in full to everyone: the free sample. */
  sample?: boolean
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

/** `+59895017142` → `+598 95 017 142`, con espacios duros. Lo que no es un número uruguayo queda igual. */
export function leadPhoneText(phone: string): string {
  if (phone.includes('*')) return phone.replace(/ /g, '\u00A0')
  const national = phone.replace(/\D/g, '').replace(/^598/, '')
  if (national.length !== 8) return phone
  const parts = national.startsWith('9')
    ? [national.slice(0, 2), national.slice(2, 5), national.slice(5)]
    : [national.slice(0, 4), national.slice(4)]
  return ['+598', ...parts].join('\u00A0')
}

/**
 * La muestra gratis (2026-12-09): uno de cada LEAD_SAMPLE_ONE_IN números se ve completo para todos,
 * marcado como muestra, para que quien no aportó vea que los datos existen antes de pagar. Decide
 * el número y no el aviso, así el mismo teléfono es muestra en todas sus filas y en todas las mesas;
 * y es fijo, así recorrer filtros no destapa más que esa fracción.
 */
export const LEAD_SAMPLE_ONE_IN = 20

export function isLeadSample(phone: string): boolean {
  const digits = phone.replace(/\D/g, '')
  const national = digits.startsWith('598') ? digits.slice(3) : digits
  if (national.length < 6) return false
  // FNV-1a de 32 bits: igual en el servidor y en los tests, sin depender de node:crypto.
  let h = 0x811c9dc5
  for (const ch of `cu-muestra:${national}`) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h % LEAD_SAMPLE_ONE_IN === 0
}

/** Cómo sale una fila de una mesa según el acceso: completa, muestra gratis o censurada. */
export function presentLeadRow<T extends { phone: string }>(
  row: T,
  full: boolean
): T & { masked: boolean; sample?: boolean } {
  if (full) return { ...row, masked: false }
  if (isLeadSample(row.phone)) return { ...row, masked: false, sample: true }
  return { ...row, phone: maskPhone(row.phone), masked: true }
}

/** Un `q` libre se usa como regex: se escapa para que un punto o un paréntesis no rompan la consulta. */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// --- Autos ------------------------------------------------------------------------------------
// El mismo escritorio para los teléfonos de autos: los escribe `sync_autos` (texto del aviso y
// páginas de automotora) y `sync_ml_contacts` (sesión del dueño en Mercado Libre). Vencen a los 21
// días, igual que en la ficha. Los de Marketplace salen de `advertcontacts`.
export const CAR_LEAD_ORIGINS = [
  'advert_text',
  'dealer_site',
  'ml_session',
  FACEBOOK_LEAD_ORIGIN,
] as const
export type CarLeadOrigin = (typeof CAR_LEAD_ORIGINS)[number]

export const CAR_LEAD_SORTS = ['observedAt', 'price', 'year', 'km', 'brand', 'dealerGap'] as const
export type CarLeadSort = (typeof CAR_LEAD_SORTS)[number]

export const CAR_CONTACT_FRESH_DAYS = 21

export interface CarLeadRow {
  id: string
  listingId: string
  phone: string
  masked: boolean
  /** One number in LEAD_SAMPLE_ONE_IN shows in full to everyone: the free sample. */
  sample?: boolean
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
  /** Lo que pagaría una automotora (punto medio, US$) y qué tan arriba pide el aviso; null sin estimación. */
  dealerMid?: number | null
  dealerGap?: number | null
  dealerFit?: 'debajo' | 'cerca' | 'negociable' | 'lejos' | null
  /** El vendedor escribe que el precio se negocia. */
  saysNegotiable?: boolean
}

// --- Productos --------------------------------------------------------------------------------
// Lo que un vendedor particular o un comercio escribió en su aviso de Marketplace, motos o
// computadoras: `advertcontacts`, que llenan los lectores de avisos antes de limpiar el texto
// público (docs/app/PRODUCT_LEADS.md). Vencen a los 30 días de la última vez que se vio el aviso.

/** Los directorios de la mesa. Espejo de `DESK_VERTICALS` (classes/advertcontacts/directories.ts). */
export const PRODUCT_LEAD_VERTICALS = [
  'cortacesped',
  'contenedores',
  'tecnologia',
  'movilidad',
  'motos',
  'computadoras',
  'repuestos',
  'equipar',
] as const

export const PRODUCT_LEAD_SORTS = ['observedAt', 'price', 'category', 'department'] as const
export const PRODUCT_LEAD_CONDITIONS = ['used', 'new'] as const
export const PRODUCT_LEAD_SELLERS = ['private', 'business'] as const
export const PRODUCT_LEAD_SOURCES = ['facebook', 'mercadolibre'] as const

/** Un rubro de la mesa, con cuántos avisos tiene hoy. */
export interface ProductLeadCategory {
  value: string
  label: string
  count: number
}

export interface ProductLeadRow {
  /** El aviso: `fb:<id>` o `ml:<MLU…>`. */
  id: string
  phone: string
  masked: boolean
  /** One number in LEAD_SAMPLE_ONE_IN shows in full to everyone: the free sample. */
  sample?: boolean
  source: (typeof PRODUCT_LEAD_SOURCES)[number]
  category: string
  categoryLabel: string
  title: string | null
  condition: (typeof PRODUCT_LEAD_CONDITIONS)[number] | null
  sellerType: (typeof PRODUCT_LEAD_SELLERS)[number] | null
  price: number | null
  currency: string | null
  department: string | null
  location: string | null
  observedAt: string
  url: string
  whatsapp: boolean | null
  whatsappCheckedAt: string | null
}
