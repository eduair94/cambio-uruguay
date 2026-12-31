// «Quiero que automotoras me hagan una oferta»: el pedido de quien quiere venderle su auto a una
// automotora, desde el tasador (/cuanto-vale-mi-auto-uruguay).
//
// Hoy el pedido SÓLO SE GUARDA (APP DB `carsellrequests`) y le avisa al dueño del sitio: todavía no
// se le manda a ninguna automotora. Eso queda para cuando se haya hablado con cada una (decisión del
// dueño, 11/12/2026), y la página lo dice: nadie deja su teléfono creyendo que ya lo van a llamar.
//
// Una sola validación para el formulario y para el servidor: lo que pasa acá pasa allá.
import { CAR_DEPARTMENTS } from './cars'

export const CAR_SELL_REQUEST_PATH = '/api/cars/sell-request'

export interface CarSellRequestInput {
  marketSlug: string
  year: number
  km: number | null
  version: string
  /** Lo que la persona espera recibir, en dólares; opcional. */
  expectedUsd: number | null
  name: string
  phone: string
  email: string
  department: string
  notes: string
  /** Aceptó que se guarde para pasárselo a automotoras cuando el servicio arranque. */
  consent: boolean
}

export type CarSellRequestError =
  | 'model'
  | 'year'
  | 'km'
  | 'expected'
  | 'name'
  | 'phone'
  | 'email'
  | 'department'
  | 'notes'
  | 'consent'

export const CAR_SELL_REQUEST_FIELD_ERRORS: readonly CarSellRequestError[] = [
  'km',
  'expected',
  'name',
  'phone',
  'email',
  'department',
  'notes',
  'consent',
]

const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''
const whole = (value: unknown): number | null => {
  const raw = typeof value === 'number' ? String(value) : typeof value === 'string' ? value : ''
  const digits = raw.replace(/\D/g, '')
  return digits ? Number(digits) : null
}

/** Un celular o fijo uruguayo, llevado a +598…; null si no lo es. */
export function uruguayPhoneOf(raw: string): string | null {
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('00598')) digits = digits.slice(5)
  else if (digits.startsWith('598')) digits = digits.slice(3)
  if (digits.startsWith('0')) digits = digits.slice(1)
  // Celular: 9 + 7 dígitos; fijo: 2 o 4 + 7 dígitos.
  return /^(?:9\d{7}|[24]\d{7})$/.test(digits) ? `+598${digits}` : null
}

/** Una dirección con una sola @, sin espacios y con un dominio que termina en .xx: sin regex que retroceda. */
export function looksLikeEmail(value: string): boolean {
  const at = value.indexOf('@')
  if (at < 1 || at !== value.lastIndexOf('@') || /\s/.test(value)) return false
  const domain = value.slice(at + 1)
  const dot = domain.lastIndexOf('.')
  return dot > 0 && domain.length - dot - 1 >= 2
}

/** El pedido limpio, o el primer campo que no cierra. */
export function carSellRequestOf(
  body: Record<string, unknown>,
  nowYear: number = new Date().getUTCFullYear()
): { request: CarSellRequestInput } | { error: CarSellRequestError } {
  const marketSlug = text(body.marketSlug, 80)
  if (!/^[a-z0-9-]{2,80}$/.test(marketSlug)) return { error: 'model' }
  const year = whole(body.year)
  if (year === null || year < 1970 || year > nowYear + 1) return { error: 'year' }
  const km = whole(body.km)
  if (km !== null && km > 1_500_000) return { error: 'km' }
  const expectedUsd = whole(body.expectedUsd)
  if (expectedUsd !== null && (expectedUsd < 300 || expectedUsd > 500_000))
    return { error: 'expected' }
  const name = text(body.name, 80)
  if (name.length < 2) return { error: 'name' }
  const phone = uruguayPhoneOf(text(body.phone, 30))
  if (!phone) return { error: 'phone' }
  const email = text(body.email, 120).toLowerCase()
  if (email && !looksLikeEmail(email)) return { error: 'email' }
  const department = CAR_DEPARTMENTS.find(item => item === body.department) ?? ''
  if (!department) return { error: 'department' }
  const notes = text(body.notes, 600)
  if (body.consent !== true) return { error: 'consent' }
  return {
    request: {
      marketSlug,
      year,
      km,
      version: text(body.version, 80),
      expectedUsd,
      name,
      phone,
      email,
      department,
      notes,
      consent: true,
    },
  }
}

export function carSellRequestMessage(error: CarSellRequestError): string {
  switch (error) {
    case 'km':
      return 'Revisá los kilómetros.'
    case 'expected':
      return 'Poné un monto en dólares, o dejalo vacío.'
    case 'name':
      return 'Decinos cómo te llamás.'
    case 'phone':
      return 'Un celular o teléfono uruguayo, por ejemplo 099 123 456.'
    case 'email':
      return 'Revisá el correo, o dejalo vacío.'
    case 'department':
      return 'Elegí dónde está el auto.'
    case 'notes':
      return 'Acortá el comentario.'
    case 'consent':
      return 'Hace falta tu permiso para guardar el pedido.'
    case 'model':
    case 'year':
      return 'Primero calculá el valor de tu auto con el tasador.'
  }
}
