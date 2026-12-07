// «Cómo cambiar en <casa>»: el bloque que explica la entidad ANTES del histórico.
//
// POR QUÉ EXISTE. Las tarjetas de «mejores cotizaciones» de la portada llevan a
// `/historico/<casa>/<moneda>`, y esa página abría directo con récords y un gráfico. Quien hace
// clic en «#1 Prex $ 40,95» no pregunta cómo se movió el precio: pregunta cómo se toma. Y la
// respuesta no es la misma en las tres clases de entidad que el sitio compara lado a lado: en una
// casa de cambio se va con billetes al mostrador, en un banco hay una pizarra y a veces otro precio
// para clientes, y en una fintech no hay mostrador y sin cuenta no hay precio.
//
// QUÉ HAY ACÁ. Sólo lo que se deduce de la FILA de la cotización (origen + tipo), con la misma
// regla que ya usa el filtro «¿Dónde cambiás?» (`exchangeChannel.ts`): el canal es una propiedad
// de la fila, no de la entidad. Lo relevado a mano de cada entidad (comisiones, límites, puntos a
// favor y en contra) vive en `casaProfile.ts` y sale por `/api/casa-profile/<casa>`, para que las
// 3.000 líneas de `casasDirectory.ts` no entren al paquete de estas páginas.
//
// PURE (sin Vue ni Nuxt): lo comparten el componente y los tests.

import { categoryForOrigin, requiresAccount } from './exchangeChannel'

/**
 * Cómo se toma una cotización:
 * - `counter`     mostrador de una casa de cambio, efectivo, sin cuenta
 * - `bankCounter` la pizarra general de un banco
 * - `app`         la app de una fintech, con saldo en la cuenta
 * - `bankApp`     el canal digital de un banco (eBROU), entre cuentas propias
 * - `transfer`    el precio de transferencia de un banco, entre cuentas propias
 */
export type QuoteAccess = 'counter' | 'bankCounter' | 'app' | 'bankApp' | 'transfer'

/** Los tipos de fila que una persona puede tomar, en el orden en que se muestran. */
const RETAIL_TYPE_ORDER = ['', 'BILLETE', 'EBROU', 'TRANSFERENCIA'] as const

const normalizeType = (type?: string | null): string =>
  String(type ?? '')
    .trim()
    .toUpperCase()

/** El canal de UNA fila. La categoría de la entidad sólo desempata las filas sin tipo. */
export function accessForRate(origin: string, type?: string | null): QuoteAccess {
  const t = normalizeType(type)
  if (t === 'TRANSFERENCIA') return 'transfer'
  if (t === 'EBROU') return 'bankApp'
  const category = categoryForOrigin(origin)
  if (category === 'fintech') return 'app'
  if (category === 'banco') return 'bankCounter'
  return 'counter'
}

/** Qué lista de pasos corresponde a cada canal: tres recorridos, no cinco. */
export type AccessJourney = 'counter' | 'account' | 'app'

export function journeyFor(access: QuoteAccess): AccessJourney {
  if (access === 'app') return 'app'
  if (access === 'bankApp' || access === 'transfer') return 'account'
  return 'counter'
}

/** Lo mínimo que hace falta de una fila del tablero o de la serie. */
export interface HowItWorksRow {
  origin?: string
  code?: string
  type?: string | null
  buy?: number | null
  sell?: number | null
  date?: string
}

/** Una cotización de la entidad lista para mostrar. */
export interface CasaQuote {
  type: string
  access: QuoteAccess
  /** Hay que ser cliente o usuario para tomarla. Igual que `requiresAccount` del comparador. */
  needsAccount: boolean
  buy: number
  sell: number
}

const isPrice = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0

/**
 * Las cotizaciones de UNA entidad para UNA moneda, una por canal.
 *
 * El tablero es un arreglo plano con todas las casas mezcladas, así que el filtro por origen es lo
 * que impide que la página de Itaú explique el precio de otra. Se quedan afuera los tipos
 * mayoristas (interbancario, fondo, cable) y cualquier tipo que este módulo no conozca: de una
 * fila que no se sabe cómo se toma no se dice cómo se toma.
 */
export function quotesFor(
  rows: readonly HowItWorksRow[] | null | undefined,
  origin: string,
  code: string
): CasaQuote[] {
  const wanted = code.trim().toUpperCase()
  const byAccess = new Map<QuoteAccess, CasaQuote & { rank: number }>()
  for (const row of rows ?? []) {
    if (row.origin !== undefined && row.origin !== origin) continue
    if (row.code !== undefined && String(row.code).toUpperCase() !== wanted) continue
    if (!isPrice(row.buy) || !isPrice(row.sell)) continue
    const type = normalizeType(row.type)
    const rank = RETAIL_TYPE_ORDER.indexOf(type as (typeof RETAIL_TYPE_ORDER)[number])
    if (rank === -1) continue
    const access = accessForRate(origin, type)
    const previous = byAccess.get(access)
    if (previous && previous.rank <= rank) continue
    byAccess.set(access, {
      type,
      access,
      needsAccount: requiresAccount(origin, type),
      buy: row.buy,
      sell: row.sell,
      rank,
    })
  }
  return [...byAccess.values()]
    .sort((a, b) => a.rank - b.rank)
    .map(({ rank: _rank, ...quote }) => quote)
}

/** Cuántos días puede atrasarse un tipo respecto del más nuevo sin dejar de ser «el de ahora». */
const SAME_BOARD_DAYS = 3

/**
 * De una serie (`/evolution/<casa>/<moneda>`, todos los tipos intercalados) a la última fila de
 * cada tipo. Un tipo que dejó de publicarse hace más de {@link SAME_BOARD_DAYS} días no entra: la
 * serie lo conserva para siempre y la tabla lo mostraría al lado del precio de hoy.
 */
export function latestRowsByType(
  rows: readonly HowItWorksRow[] | null | undefined
): HowItWorksRow[] {
  const latest = new Map<string, HowItWorksRow & { at: number }>()
  for (const row of rows ?? []) {
    const at = Date.parse(String(row.date ?? ''))
    if (!Number.isFinite(at)) continue
    const type = normalizeType(row.type)
    const previous = latest.get(type)
    if (!previous || at >= previous.at) latest.set(type, { ...row, at })
  }
  const newest = Math.max(...[...latest.values()].map(row => row.at))
  const limit = newest - SAME_BOARD_DAYS * 86_400_000
  return [...latest.values()].filter(row => row.at >= limit).map(({ at: _at, ...row }) => row)
}

/**
 * Cuántas unidades usar en el ejemplo. Cien dólares se entienden; cien pesos argentinos son tres
 * pesos uruguayos y una onza de oro no se compra de a cien.
 */
export function exampleAmount(sell: number): number {
  if (sell >= 1000) return 1
  if (sell >= 5) return 100
  if (sell >= 0.5) return 1000
  return 10_000
}

/** Una fecha `AAAA-MM-DD` como `DD/MM/AAAA`, sin pasar por `Date` (no depende de la zona). */
export function isoDayToDmy(day: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(day)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : day
}

// ---------------------------------------------------------------------------
// «De un vistazo»: lo que el lector quiere saber antes de leer nada más
// ---------------------------------------------------------------------------

/**
 * ¿Hace falta cuenta para tomar los precios de esta entidad?
 * `depends` es el caso de un banco: la pizarra no, el canal digital sí.
 */
export type AccountAnswer = 'no' | 'yes' | 'depends'

export function accountAnswer(
  quotes: readonly CasaQuote[],
  fallback: AccessJourney
): AccountAnswer {
  if (!quotes.length) return fallback === 'counter' ? 'no' : 'yes'
  const withAccount = quotes.filter(quote => quote.needsAccount).length
  if (withAccount === 0) return 'no'
  return withAccount === quotes.length ? 'yes' : 'depends'
}

// ---------------------------------------------------------------------------
// La calculadora: la cuenta con el monto del lector
// ---------------------------------------------------------------------------

/** En qué está expresado el monto que escribe el lector. */
export type AmountUnit = 'foreign' | 'pesos'

export interface Conversion {
  /**
   * Con el monto en moneda extranjera: pesos que cuesta comprarla.
   * Con el monto en pesos: moneda extranjera que se compra con esos pesos.
   */
  buying: number
  /**
   * Con el monto en moneda extranjera: pesos que deja venderla.
   * Con el monto en pesos: moneda extranjera que hay que vender para recibir esos pesos.
   */
  selling: number
}

/**
 * La cuenta de un monto contra una cotización. Se compra a la VENTA de la entidad y se vende a su
 * COMPRA, en las dos direcciones; un monto o un precio que no son números positivos no dan cuenta.
 */
export function convertAtQuote(
  quote: { buy: number; sell: number } | null,
  amount: number,
  unit: AmountUnit
): Conversion | null {
  if (!quote || !isPrice(quote.buy) || !isPrice(quote.sell) || !isPrice(amount)) return null
  return unit === 'foreign'
    ? { buying: amount * quote.sell, selling: amount * quote.buy }
    : { buying: amount / quote.sell, selling: amount / quote.buy }
}

/** El monto en pesos con que arranca la calculadora: del orden de cien unidades, redondo. */
export function examplePesos(sell: number): number {
  const rough = exampleAmount(sell) * sell
  const step = rough >= 50_000 ? 10_000 : 1000
  return Math.max(step, Math.round(rough / step) * step)
}

// ---------------------------------------------------------------------------
// Sucursales: cuáles mostrar y si están abiertas
// ---------------------------------------------------------------------------

const CENTRAL_RE = /central|matriz|principal/i

/**
 * El orden en que se muestran las sucursales de una entidad: la casa central, después las de
 * Montevideo y después el resto, cada grupo en el orden del registro. Con tres lugares para
 * mostrar, la central es la que más gente busca y Montevideo donde está la mayoría.
 */
export function rankBranches<T extends { name: string; dept: string }>(
  branches: readonly T[]
): T[] {
  const rank = (branch: T) =>
    CENTRAL_RE.test(branch.name) ? 0 : /^montevideo$/i.test(branch.dept.trim()) ? 1 : 2
  return branches
    .map((branch, index) => ({ branch, index, rank: rank(branch) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(entry => entry.branch)
}

/** Localidad y departamento sin repetir «Montevideo, Montevideo». */
export function branchPlace(branch: { locality?: string; dept?: string }): string {
  const parts = [branch.locality, branch.dept].map(part => part?.trim()).filter(Boolean)
  return [...new Set(parts)].join(', ')
}

/** Una franja de atención: días (0 = lunes) y horas `HH:MM`, como `parseOpeningHours`. */
export interface OpeningDayWindow {
  days: number[]
  opens: string
  closes: string
}

const clockMinutes = (clock: string): number => {
  const [hours, minutes] = clock.split(':').map(Number)
  return (hours ?? 0) * 60 + (minutes ?? 0)
}

const WEEKDAY_INDEX: Readonly<Record<string, number>> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
}

/** El día (0 = lunes) y el minuto del día en Montevideo, esté donde esté el reloj del lector. */
export function montevideoMoment(now: Date): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Montevideo',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const part = (type: string) => parts.find(entry => entry.type === type)?.value ?? ''
  return {
    day: WEEKDAY_INDEX[part('weekday')] ?? 0,
    minutes: Number(part('hour')) * 60 + Number(part('minute')),
  }
}

/**
 * Si una sucursal está dentro de su horario habitual en este momento.
 *
 * `null` cuando no hay ninguna franja leída: un horario que no se pudo interpretar no es «cerrado».
 * Una franja que cruza la medianoche («de 12 a 4 am») sigue abierta en la madrugada del día
 * siguiente. No sabe de feriados: la página lo aclara al lado.
 */
export function openStatus(
  windows: readonly OpeningDayWindow[],
  now: Date
): 'open' | 'closed' | null {
  if (!windows.length) return null
  const { day, minutes } = montevideoMoment(now)
  const yesterday = (day + 6) % 7
  for (const window of windows) {
    const opens = clockMinutes(window.opens)
    const closes = clockMinutes(window.closes)
    if (closes > opens) {
      if (window.days.includes(day) && minutes >= opens && minutes < closes) return 'open'
      continue
    }
    if (window.days.includes(day) && minutes >= opens) return 'open'
    if (window.days.includes(yesterday) && minutes < closes) return 'open'
  }
  return 'closed'
}
