// Tope y vigencia de un descuento con tarjeta, como los publica el BANCO en su página de
// beneficios (job del backend `currency-bank-benefits`, APP DB `bankbenefitsnapshots`). Bankos, la
// fuente del mapa, trae el porcentaje y los días pero ninguno de estos dos datos.
//
// Reglas de lo que se muestra:
// - El tope se rotula con las palabras del banco: «tope de compra» (hasta qué monto de compra
//   aplica el descuento) y «tope de descuento» (cuánto devuelve como máximo) no son lo mismo. Si
//   el banco no dice cuál, el rótulo tampoco.
// - Un dato vencido no se muestra: ni un beneficio cuya fecha de fin pasó, ni uno leído hace más
//   de `BANK_TERMS_MAX_AGE_DAYS` (la fuente está caída y ya no sabemos si sigue igual).
// - La frase del banco viaja entera (`capText`) para citarla en el detalle.

export type BankTermsCapKind = 'purchase' | 'discount' | 'unspecified'

export interface BankTerms {
  /** Último día (AAAA-MM-DD) en que rige, o null si el banco no publica fecha de fin. */
  until: string | null
  /** Los días como los escribe el banco («Jueves y Domingos»). */
  days: string | null
  /** La frase del tope, tal como está en las bases. */
  capText: string | null
  capAmount: number | null
  capCurrency: 'UYU' | 'USD' | null
  capKind: BankTermsCapKind | null
  capPer: string | null
  noCap: boolean
  sourceUrl: string
  /** Día (AAAA-MM-DD) en que se leyó de la página del banco. */
  checkedOn: string
}

/** bankId → brandId → condiciones. */
export type BankTermsMap = Record<string, Record<string, BankTerms>>

export interface BankTermsResponse {
  generatedAt: string | null
  terms: BankTermsMap
}

/** Con la fuente caída, lo guardado deja de mostrarse a la semana. */
export const BANK_TERMS_MAX_AGE_DAYS = 7

const DAY_MS = 86_400_000
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
const PER = new Set([
  'por mes y por cuenta',
  'por mes y por tarjeta',
  'por mes',
  'por compra',
  'por cuenta',
  'por tarjeta',
])

/** El día de hoy en Uruguay (UTC−3, sin horario de verano), como AAAA-MM-DD. */
export function uruguayToday(now: Date = new Date()): string {
  return new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10)
}

const text = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null
  const clean = value.replace(/\s+/g, ' ').trim()
  return clean && clean.length <= max ? clean : null
}

/** Las condiciones de UNA marca, campo por campo, o null si no hay nada vigente que mostrar. */
export function toBankTerms(raw: unknown, now: Date = new Date()): BankTerms | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const today = uruguayToday(now)

  const checkedMs = Date.parse(String(row.checkedAt ?? ''))
  if (!Number.isFinite(checkedMs)) return null
  if (now.getTime() - checkedMs > BANK_TERMS_MAX_AGE_DAYS * DAY_MS) return null

  const until = typeof row.until === 'string' && ISO_DAY.test(row.until) ? row.until : null
  if (until && until < today) return null
  const from = typeof row.from === 'string' && ISO_DAY.test(row.from) ? row.from : null
  if (from && from > today) return null

  let sourceUrl: string
  try {
    const url = new URL(String(row.sourceUrl ?? ''))
    if (url.protocol !== 'https:') return null
    sourceUrl = url.toString()
  } catch {
    return null
  }

  const capText = text(row.capText, 220)
  const amount = Number(row.capAmount)
  const capAmount = capText && Number.isFinite(amount) && amount > 0 ? amount : null
  const capCurrency =
    row.capCurrency === 'UYU' || row.capCurrency === 'USD' ? row.capCurrency : null
  const capKind =
    row.capKind === 'purchase' || row.capKind === 'discount' || row.capKind === 'unspecified'
      ? row.capKind
      : null
  const noCap = row.noCap === true && !capText
  if (!capText && !noCap && !until) return null

  return {
    until,
    days: text(row.days, 60),
    capText,
    capAmount: capAmount && capCurrency ? capAmount : null,
    capCurrency: capAmount && capCurrency ? capCurrency : null,
    capKind: capText ? (capKind ?? 'unspecified') : null,
    capPer: capText && typeof row.capPer === 'string' && PER.has(row.capPer) ? row.capPer : null,
    noCap,
    sourceUrl,
    checkedOn: uruguayToday(new Date(checkedMs)),
  }
}

/** El documento del job a lo que viaja al navegador: sólo lo vigente, sólo los campos de arriba. */
export function toBankTermsResponse(doc: unknown, now: Date = new Date()): BankTermsResponse {
  const source = (doc ?? {}) as { generatedAt?: unknown; terms?: unknown }
  const terms: BankTermsMap = {}
  if (source.terms && typeof source.terms === 'object') {
    for (const [bankId, byBrand] of Object.entries(source.terms as Record<string, unknown>)) {
      if (!byBrand || typeof byBrand !== 'object') continue
      const out: Record<string, BankTerms> = {}
      for (const [brandId, raw] of Object.entries(byBrand as Record<string, unknown>)) {
        const row = toBankTerms(raw, now)
        if (row) out[brandId] = row
      }
      if (Object.keys(out).length) terms[bankId] = out
    }
  }
  return {
    generatedAt: typeof source.generatedAt === 'string' ? source.generatedAt : null,
    terms,
  }
}

/** «$ 10.000», «US$ 300». A mano y no con Intl: el punto de miles no depende del ICU de quien renderiza. */
const money = (amount: number, currency: 'UYU' | 'USD'): string =>
  `${currency === 'USD' ? 'US$' : '$'} ${String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`

/**
 * El tope en pocas palabras: «Tope de compra $ 10.000», «Tope de descuento $ 1.500 por compra»,
 * «Tope $ 10.000 por compra» (el banco no dice de qué), «Con tope» (dos montos: la frase entera va
 * en el detalle), «Sin tope». Vacío si el banco no publica nada.
 */
export function capLabel(terms: BankTerms): string {
  if (terms.capText && terms.capAmount && terms.capCurrency) {
    const amount = money(terms.capAmount, terms.capCurrency)
    if (terms.capKind === 'purchase') {
      const per = terms.capPer && terms.capPer !== 'por compra' ? ` ${terms.capPer}` : ''
      return `Tope de compra ${amount}${per}`
    }
    const per = terms.capPer ? ` ${terms.capPer}` : ''
    return terms.capKind === 'discount'
      ? `Tope de descuento ${amount}${per}`
      : `Tope ${amount}${per}`
  }
  if (terms.capText) return 'Con tope'
  return terms.noCap ? 'Sin tope' : ''
}

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

/** «31 de enero», y con el año cuando no es el de hoy. Sin Intl: el texto es igual en SSR y navegador. */
export function dayLabel(isoDay: string, now: Date = new Date()): string {
  const [year, month, day] = isoDay.split('-').map(Number) as [number, number, number]
  const sameYear = String(year) === uruguayToday(now).slice(0, 4)
  return `${day} de ${MONTHS[month - 1] ?? ''}${sameYear ? '' : ` de ${year}`}`
}

/** «hasta el 31 de enero», o vacío si el banco no publica fecha de fin. */
export function untilLabel(terms: BankTerms, now: Date = new Date()): string {
  return terms.until ? `hasta el ${dayLabel(terms.until, now)}` : ''
}

/** Días que faltan para que termine (0 = termina hoy), o null sin fecha de fin. */
export function daysLeft(terms: BankTerms, now: Date = new Date()): number | null {
  if (!terms.until) return null
  return Math.round((Date.parse(terms.until) - Date.parse(uruguayToday(now))) / DAY_MS)
}

/** La línea de la lista: «Tope de compra $ 10.000 · hasta el 31 de enero». */
export function termsLine(terms: BankTerms, now: Date = new Date()): string {
  return [capLabel(terms), untilLabel(terms, now)].filter(Boolean).join(' · ')
}

/** Las condiciones de una marca con un banco, si el banco las publica. */
export function termsFor(
  map: BankTermsMap | null | undefined,
  bankId: string,
  brandId: string
): BankTerms | null {
  return map?.[bankId]?.[brandId] ?? null
}
