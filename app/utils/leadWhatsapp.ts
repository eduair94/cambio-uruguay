// Lo que el popup de WhatsApp de las mesas de contactos recibe de `/api/lead-whatsapp` y las piezas
// que comparten la API y el componente (components/LeadWhatsappDialog.vue). El perfil lo guarda el
// job `currency-wa-check` (classes/wacheck/profile.ts) campo por campo; ver
// docs/app/CONTACTOS_WHATSAPP.md.

export type WeekDay = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'

export interface LeadWaBusiness {
  name: string | null
  description: string | null
  categories: string[]
  email: string | null
  websites: string[]
  address: string | null
  location: { lat: number; lng: number } | null
  hours: Partial<Record<WeekDay, string>> | null
  memberSince: string | null
  verifiedLevel: string | null
  official: boolean
  linkedToFacebook: boolean
}

export interface LeadWaProfile {
  name: string | null
  about: string | null
  aboutHistory: Array<{ about: string; date: string | null }>
  photoUrl: string | null
  isEnterprise: boolean
  isVerified: boolean
  business: LeadWaBusiness | null
}

export interface LeadWhatsappDetail {
  /** Completo o censurado, como en la fila. */
  phone: string
  masked: boolean
  /** `yes`/`no` según el checker; null = todavía sin veredicto. */
  status: 'yes' | 'no' | null
  /** MOBILE / FIXED_LINE, como lo dice el checker. */
  lineType: string | null
  checkedAt: string | null
  /** Se ve también con el número censurado: es una marca de la cuenta, no la identifica. */
  isBusiness: boolean | null
  /** Sólo con el número completo. null = no hay perfil leído (o no se puede ver). */
  profile: LeadWaProfile | null
  profileAt: string | null
  /** `https://wa.me/...` sólo con el número completo y si tiene WhatsApp. */
  waUrl: string | null
  /** Sólo de un negocio con ficha en Google Maps: el teléfono de arriba es de ahí, pedido recién. */
  place?: LeadWaPlace
}

export interface LeadWaPlace {
  name: string
  /** «lunes: 9:00–18:00», un renglón por día. */
  hours: string[]
  website: string | null
  /** El WhatsApp que publica en su sitio, si no es el teléfono de Google Maps. */
  siteWhatsapp: string | null
}

/** `+598 99 123 456` → `https://wa.me/59899123456?text=…`. null si no es un número entero. */
export function waMeUrl(phone: string, text?: string | null): string | null {
  const digits = phone.replace(/\D/g, '')
  if (!/^598\d{8}$/.test(digits)) return null
  const message = text?.trim()
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`
}

/** El primer mensaje que propone el botón: dice por qué aviso escribe, nada más. */
export function waGreeting(title: string | null | undefined): string {
  const clean = title?.trim().replace(/\s+/g, ' ').slice(0, 120)
  return clean ? `Hola, te escribo por el aviso «${clean}».` : 'Hola, te escribo por tu aviso.'
}

export const WEEKDAY_LABELS: ReadonlyArray<[WeekDay, string]> = [
  ['mon', 'Lunes'],
  ['tue', 'Martes'],
  ['wed', 'Miércoles'],
  ['thu', 'Jueves'],
  ['fri', 'Viernes'],
  ['sat', 'Sábado'],
  ['sun', 'Domingo'],
]

/** El modo de horario de WhatsApp en castellano; una franja («09:00–18:00») pasa tal cual. */
export function hoursLabel(value: string): string {
  if (value === 'open_24h') return 'Abierto las 24 horas'
  if (value === 'closed') return 'Cerrado'
  if (value === 'appointment_only') return 'Con cita previa'
  return value
}

export function lineTypeLabel(value: string | null): string | null {
  if (value === 'MOBILE') return 'Celular'
  if (value === 'FIXED_LINE') return 'Teléfono fijo'
  if (value === 'FIXED_LINE_OR_MOBILE') return 'Fijo o celular'
  return null
}

export function verifiedLevelLabel(value: string | null): string | null {
  if (value === 'low') return 'Verificación básica de WhatsApp'
  if (value === 'medium') return 'Verificación media de WhatsApp'
  if (value === 'high') return 'Verificación alta de WhatsApp'
  return null
}

/** Los rubros de WhatsApp Business llegan en inglés; los más comunes de estas mesas, en castellano. */
const CATEGORY_LABELS: Record<string, string> = {
  'Real Estate': 'Inmobiliaria',
  'Real Estate Agent': 'Agente inmobiliario',
  'Real Estate Service': 'Servicios inmobiliarios',
  'Automotive Service': 'Servicios para autos',
  Automotive: 'Automotor',
  'Car Dealership': 'Automotora',
  'Automotive Dealership': 'Automotora',
  'Vehicle Service': 'Servicios para vehículos',
  'Other Business': 'Otro rubro',
  'Professional Services': 'Servicios profesionales',
  'Shopping & Retail': 'Comercio',
  Finance: 'Finanzas',
  'Construction Company': 'Construcción',
  'Public Service': 'Servicio público',
}

export function categoryLabel(value: string): string {
  return CATEGORY_LABELS[value] ?? value
}
