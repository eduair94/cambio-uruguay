/**
 * The saved search of a lead desk (`lead-search`, docs/app/PROPERTY_LEADS.md «Aviso diario»): a
 * daily email with the contacts the desk did not have yesterday for those filters, with the full
 * numbers. Only for accounts with the ad-free donation (it is what the donation pays for), and
 * always daily: a contact list is worked once a day, not every hour.
 */
import { RentalAlertValidationError } from './alertErrors'
import { LEAD_FILTER_KEYS, leadDeskLink, type LeadVertical } from './propertyLeads'

export const LEAD_ALERT_VERTICALS: readonly LeadVertical[] = ['viviendas', 'autos']

/** Saved lead searches per account: three with the donation, twenty with the Empresa tier. */
/** Searches with a daily email per plan; below Completo there are none (the numbers are masked). */
export const LEAD_ALERT_LIMITS = { completo: 3, empresa: 20 } as const
export function leadAlertLimit(tier: string | null | undefined): number {
  if (tier === 'empresa') return LEAD_ALERT_LIMITS.empresa
  return tier === 'completo' ? LEAD_ALERT_LIMITS.completo : 0
}

/** Paging and order are how the desk shows rows; the alert only ever looks at what is new. */
const PRESENTATION = new Set(['sort', 'order', 'page', 'perPage', 'days'])
const NUMERIC = new Set(['bedrooms', 'priceMin', 'priceMax', 'yearMin', 'yearMax', 'kmMax'])

export function isLeadVertical(value: unknown): value is LeadVertical {
  return (LEAD_ALERT_VERTICALS as readonly unknown[]).includes(value)
}

/**
 * `{ vertical, ...the desk's own filters }`, sorted. An unknown criterion is refused instead of
 * dropped: dropping it would turn a narrow search into a broad one.
 */
export function normalizeLeadAlertFilters(input: unknown): Record<string, string> {
  if (input === null || typeof input !== 'object' || Array.isArray(input))
    throw new RentalAlertValidationError('invalid_alert')
  const record = input as Record<string, unknown>
  if (Object.keys(record).length > 30) throw new RentalAlertValidationError('invalid_alert')
  const vertical = record.vertical
  if (!isLeadVertical(vertical)) throw new RentalAlertValidationError('invalid_alert')
  const allowed = new Set(LEAD_FILTER_KEYS[vertical])
  const out: Record<string, string> = { vertical }
  for (const [key, raw] of Object.entries(record)) {
    if (key === 'vertical' || PRESENTATION.has(key)) continue
    if (raw === undefined || raw === null || raw === '') continue
    if (!allowed.has(key)) throw new RentalAlertValidationError('unsupported_filter')
    if (!['string', 'number'].includes(typeof raw))
      throw new RentalAlertValidationError('invalid_alert')
    const value = String(raw).trim()
    if (!value) continue
    if (value.length > 80) throw new RentalAlertValidationError('invalid_alert')
    if (NUMERIC.has(key) && !/^\d+$/.test(value))
      throw new RentalAlertValidationError('unsupported_filter')
    out[key] = value
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)))
}

/** The desk with the same filters: where the email's button and the panel lead. */
export function leadAlertSearchUrl(filters: Record<string, string>, prefix = ''): string {
  const vertical = isLeadVertical(filters.vertical) ? filters.vertical : 'viviendas'
  const { vertical: _vertical, ...rest } = filters
  return `${prefix}${leadDeskLink(vertical, rest)}`
}

/** `v:<listingId>` / `a:<key>`: one id space for the engine, two collections behind it. */
export function leadAlertEventId(vertical: LeadVertical, id: string): string {
  return `${vertical === 'autos' ? 'a' : 'v'}:${id}`
}

export function parseLeadAlertEventId(id: string): { vertical: LeadVertical; id: string } | null {
  const match = /^([va]):(.{1,200})$/.exec(id)
  if (!match) return null
  return { vertical: match[1] === 'a' ? 'autos' : 'viviendas', id: match[2]! }
}

const CHIP_LABEL: Record<string, string> = {
  q: 'Texto',
  neighborhood: 'Barrio',
  propertyType: 'Tipo',
  bedrooms: 'Dormitorios',
  priceMin: 'Desde',
  priceMax: 'Hasta',
  currency: 'Moneda',
  agency: 'Anunciante',
  origin: 'Origen',
  model: 'Modelo',
  yearMin: 'Año desde',
  yearMax: 'Año hasta',
  kmMax: 'Hasta km',
  fuel: 'Combustible',
  bodyType: 'Carrocería',
}
const CHIP_VALUE: Record<string, Record<string, string>> = {
  operation: { rent: 'Alquiler', sale: 'Venta' },
  sellerType: {
    inmobiliaria: 'Inmobiliarias',
    particular: 'Particulares',
    dealer: 'Automotoras',
    private: 'Particulares',
  },
  wa: { yes: 'Con WhatsApp', no: 'Sin WhatsApp', unknown: 'WhatsApp sin consultar' },
}

/** What the account panel shows of a saved lead search (the desks are in Spanish only). */
export function leadAlertChips(filters: Record<string, unknown>): string[] {
  const chips = [filters.vertical === 'autos' ? 'Contactos de autos' : 'Contactos inmobiliarios']
  for (const [key, raw] of Object.entries(filters)) {
    if (key === 'vertical' || typeof raw !== 'string' || !raw) continue
    if (key === 'department' || key === 'brand') chips.push(raw)
    else if (CHIP_VALUE[key]) chips.push(CHIP_VALUE[key]![raw] ?? raw)
    else chips.push(`${CHIP_LABEL[key] ?? key}: ${raw}`)
  }
  return chips
}
