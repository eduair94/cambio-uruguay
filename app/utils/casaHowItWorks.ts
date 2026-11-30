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

export interface WorkedExample {
  amount: number
  /** Pesos que cuesta COMPRAR `amount` unidades (se paga la venta). */
  cost: number
  /** Pesos que deja VENDER `amount` unidades (se cobra la compra). */
  proceeds: number
  /** Lo que se pierde al comprar y vender en el mismo momento, en % de lo pagado. */
  roundTripLossPct: number
}

/** La cuenta de compra y venta con un precio concreto, o null si el precio no cierra. */
export function workedExample(quote: { buy: number; sell: number } | null): WorkedExample | null {
  if (!quote || !isPrice(quote.buy) || !isPrice(quote.sell) || quote.buy > quote.sell) return null
  const amount = exampleAmount(quote.sell)
  return {
    amount,
    cost: amount * quote.sell,
    proceeds: amount * quote.buy,
    roundTripLossPct: ((quote.sell - quote.buy) / quote.sell) * 100,
  }
}

/** Una fecha `AAAA-MM-DD` como `DD/MM/AAAA`, sin pasar por `Date` (no depende de la zona). */
export function isoDayToDmy(day: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(day)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : day
}
