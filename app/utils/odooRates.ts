// /odoo-tipo-de-cambio-uruguay: cómo hacer que Odoo actualice sus tipos de cambio con las
// cotizaciones de cambio-uruguay.com (el BROU o cualquiera de las casas que lee el sitio).
//
// El módulo y el script viven en integrations/odoo/ y la página los muestra tal cual (import ?raw);
// el descargable es public/descargas/odoo-cambio-uruguay.zip (scripts/pack-odoo-module.mjs).
// Probado el 29/11/2026 en contenedores oficiales de Odoo 16, 17, 18 y 19: instala, el cron queda
// diario y sin límite de llamadas, y dos corridas el mismo día actualizan la tasa sin duplicarla.

export const ODOO_PAGE_PATH = '/odoo-tipo-de-cambio-uruguay'
export const ODOO_ZIP_PATH = '/descargas/odoo-cambio-uruguay.zip'
export const ODOO_API_URL = 'https://api.cambio-uruguay.com/'
export const ODOO_TESTED_VERSIONS = ['16', '17', '18', '19'] as const
export const ODOO_TESTED_ON = '29/11/2026'

/** Monedas que el ejemplo en vivo muestra: las que las casas uruguayas cotizan todas. */
export const ODOO_CURRENCIES = ['USD', 'EUR', 'BRL', 'ARS'] as const
export type OdooCurrency = (typeof ODOO_CURRENCIES)[number]

export type OdooSide = 'sell' | 'buy'

export interface OdooQuoteRow {
  origin: string
  code: string
  type?: string
  buy?: number
  sell?: number
}

/**
 * La cotización que lee el módulo: la fila de esa casa y moneda SIN tipo especial (`type` vacío).
 * El BROU publica además "eBROU" y una casa publica un "INTERBANCARIO"; el módulo los ignora a
 * propósito, igual que esta función, para que el ejemplo de la página diga lo mismo que Odoo.
 */
export function odooQuote(
  rows: readonly OdooQuoteRow[],
  origin: string,
  code: string,
  side: OdooSide
): number | null {
  const row = rows.find(r => r.origin === origin && r.code === code && !r.type)
  const value = row?.[side]
  return typeof value === 'number' && value > 0 ? value : null
}

/**
 * Lo que Odoo guarda en `res.currency.rate.rate` cuando la moneda de la compañía es el peso:
 * unidades de la moneda extranjera por UN peso. Con el dólar a $ 41,90 eso es 1 / 41,90.
 */
export function odooRate(pesosPerUnit: number): number {
  return 1 / pesosPerUnit
}

/** Una fila de GET /official-rates (classes/official_rates.ts). */
export interface OdooOfficialRate {
  code: string
  type: string
  day: string
  buy: number
  sell: number
  primary: boolean
}

/**
 * La cotización oficial que guarda el módulo con ORIGIN = "bcu": la fila `primary` de la moneda
 * (el billete para el dólar), con el día que publica el BCU.
 */
export function odooOfficialQuote(
  rows: readonly OdooOfficialRate[],
  code: string
): { pesos: number; day: string } | null {
  const row = rows.find(r => r.code === code && r.primary)
  const pesos = row?.sell || row?.buy
  return row && pesos && pesos > 0 ? { pesos, day: row.day } : null
}

/** Casas que pueden alimentar el módulo hoy: las que tienen dólar sin tipo especial. BROU primero. */
export function odooOrigins(rows: readonly OdooQuoteRow[]): string[] {
  const origins = new Set(
    rows.filter(r => r.code === 'USD' && !r.type && (r.sell ?? 0) > 0).map(r => r.origin)
  )
  return [...origins].sort((a, b) =>
    a === 'brou' ? -1 : b === 'brou' ? 1 : originLabel(a).localeCompare(originLabel(b), 'es')
  )
}

const LABELS: Record<string, string> = {
  brou: 'BROU',
  bcu: 'BCU',
  bbva: 'BBVA',
  hsbc: 'HSBC',
  itau: 'Itaú',
  oca: 'OCA',
}

/** "cambio_aguerrebere" → "Cambio Aguerrebere"; las siglas conocidas, en mayúsculas. */
export function originLabel(origin: string): string {
  if (LABELS[origin]) return LABELS[origin]
  return origin
    .split('_')
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}
