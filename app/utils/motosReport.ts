// `/motos-usadas-uruguay/mercado`: el informe del mercado de motos usadas.
//
// POR QUÉ ESTE ARCHIVO. El job `sync_motos.ts` ya calcula el informe entero y lo guarda en
// `motomarketsnapshots` bajo la clave reservada `_informe` (`PublicMotoReport` en
// `classes/motos/types.ts`), pero del lado del app sólo se leía un recorte: `motoMarketSummaryOf`
// (`utils/motos.ts`) devuelve cilindradas, tipos y tramos de presupuesto para el bloque «El mercado
// en números» del directorio, y deja sin leer las marcas, el combustible, quién vende, la
// depreciación por modelo, los modelos de cada tramo y los `caveats` que el propio informe escribe.
// Autos tiene su página de informe desde el 18/9/2026 (`/mercado-de-autos-usados-uruguay`); motos
// no tenía ninguna, así que la mitad del informe se calculaba todos los días y no la leía nadie.
//
// MÓDULO PURO (sin Vue/Nuxt) para que la página, la ruta de la API y
// `app/tests/unit/motosReport.test.ts` compartan una sola proyección.
//
// LA PROYECCIÓN ES CAMPO POR CAMPO, como `motoMarketSummaryOf` y como `publicTopPages.ts` del
// backend: el documento vecino de la misma colección es la ficha de un modelo, y un `select` ancho
// publicaría cosas que esta página no revisó. Un campo que falta es una lista vacía y una cifra que
// no es un número finito es `null`: el informe que el job escribe el primer día tiene menos cosas
// que el de la semana siguiente, y ninguna de las dos formas puede tirar la página abajo.
//
// LO QUE MIDE ES OFERTA, NUNCA VENTAS. En Uruguay las transferencias de usados no se publican por
// modelo, así que «el modelo con más avisos» quiere decir eso y nada más. La misma advertencia está
// en la página de autos y en `classes/motos/report.ts`.

import type { MotoPublicFuel, MotoPublicSellerType, MotoPublicType } from './motosPublic'

/**
 * La ruta canónica de la página.
 *
 * CUELGA DEL DIRECTORIO y no es una ruta raíz como su gemela de autos
 * (`/mercado-de-autos-usados-uruguay`), por una razón de valuación y no de estética: el plan de
 * ingreso ya tiene `/motos-usadas-uruguay/` en `DIRECTORIO_PREFIXES`
 * (`classes/revenueplan/value.ts`), así que acá la página nace en el MISMO tramo que su gemela
 * —`directorio`, el que esa familia midió— sin que nadie tenga que acordarse de listarla. Una ruta
 * raíz nueva conserva su path entero en `bucketOf`, cae en `otro` y vale 1× hasta que alguien la
 * agregue a mano, que es el accidente que `tests/unit/contenidoTramoParity.test.ts` y
 * `directoriosTramoParity.test.ts` existen para delatar. Y la ruta dice igual la consulta que busca
 * («mercado de motos usadas uruguay»), que es lo único que el path aporta.
 */
export const MOTO_REPORT_PATH = '/motos-usadas-uruguay/mercado'

/** Fecha de publicación de la página, para el `datePublished` del JSON-LD. */
export const MOTO_REPORT_PUBLISHED_ON = '2026-12-01'

export interface MotoReportBrand {
  slug: string
  name: string
  adverts: number
  medianUsd: number | null
}

/** Un tramo de cilindrada. `sin-dato` SE PUBLICA: la ausencia se declara, no se esconde. */
export interface MotoReportDisplacement {
  band: string
  label: string
  adverts: number
  medianUsd: number | null
}

export interface MotoReportType {
  type: MotoPublicType | 'sin-dato'
  adverts: number
}

export interface MotoReportFuel {
  fuel: MotoPublicFuel | 'sin-dato'
  adverts: number
}

export interface MotoReportSeller {
  sellerType: MotoPublicSellerType | 'sin-dato'
  adverts: number
  medianUsd: number | null
}

export interface MotoReportDepreciationPoint {
  year: number
  adverts: number
  medianUsd: number
}

export interface MotoReportDepreciation {
  slug: string
  brand: string
  model: string
  adverts: number
  /** Caída anual de la mediana, como fracción: 0,08 es «pierde 8 % por año». */
  annualDrop: number
  points: MotoReportDepreciationPoint[]
}

export interface MotoReportBudgetModel {
  slug: string
  brand: string
  model: string
  adverts: number
}

export interface MotoReportBudget {
  maxUsd: number
  adverts: number
  models: MotoReportBudgetModel[]
}

/** El informe que la página dibuja. Espejo del recorte público de `PublicMotoReport`. */
export interface MotoMarketReport {
  generatedAt: string
  usdUyu: number | null
  adverts: number
  brands: MotoReportBrand[]
  displacements: MotoReportDisplacement[]
  types: MotoReportType[]
  fuels: MotoReportFuel[]
  sellers: MotoReportSeller[]
  depreciation: MotoReportDepreciation[]
  budgets: MotoReportBudget[]
  /** Lo que el informe NO puede decir, dicho por el propio job. */
  caveats: string[]
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/** Un entero positivo, o 0. Un `NaN`, un string o un negativo no cuentan como avisos. */
function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0
}

/** Una cifra de dinero, o `null`. Nunca 0: una mediana de cero dólares no es un precio. */
function money(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function rows(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

/**
 * El informe guardado, proyectado campo por campo, o `null` si no hay informe que publicar.
 *
 * Devuelve `null` —y la página dibuja «se está calculando»— cuando el documento no existe, cuando
 * `adverts` no es un número positivo o cuando no quedó ninguna fila de ninguna de las dos
 * composiciones que la página usa como columna vertebral (cilindrada y marcas). Un informe que
 * tiene avisos pero todavía no tiene depreciación es válido: ese bloque simplemente no se dibuja.
 */
export function motoMarketReportOf(report: unknown): MotoMarketReport | null {
  if (!isRecord(report)) return null
  const adverts = count(report.adverts)
  if (adverts <= 0) return null

  const brands = rows(report.brands)
    .filter(isRecord)
    .map(row => ({
      slug: text(row.slug),
      name: text(row.name),
      adverts: count(row.adverts),
      medianUsd: money(row.medianUsd),
    }))
    .filter(row => row.name !== '' && row.adverts > 0)

  const displacements = rows(report.displacements)
    .filter(isRecord)
    .map(row => ({
      band: text(row.band),
      label: text(row.label),
      adverts: count(row.adverts),
      medianUsd: money(row.medianUsd),
    }))
    .filter(row => row.band !== '' && row.label !== '' && row.adverts > 0)

  if (!brands.length && !displacements.length) return null

  return {
    generatedAt: text(report.generatedAt),
    usdUyu: money(report.usdUyu),
    adverts,
    brands,
    displacements,
    types: rows(report.types)
      .filter(isRecord)
      .map(row => ({ type: text(row.type) as MotoReportType['type'], adverts: count(row.adverts) }))
      .filter(row => String(row.type) !== '' && row.adverts > 0),
    fuels: rows(report.fuels)
      .filter(isRecord)
      .map(row => ({ fuel: text(row.fuel) as MotoReportFuel['fuel'], adverts: count(row.adverts) }))
      .filter(row => String(row.fuel) !== '' && row.adverts > 0),
    sellers: rows(report.sellers)
      .filter(isRecord)
      .map(row => ({
        sellerType: text(row.sellerType) as MotoReportSeller['sellerType'],
        adverts: count(row.adverts),
        medianUsd: money(row.medianUsd),
      }))
      .filter(row => String(row.sellerType) !== '' && row.adverts > 0),
    depreciation: rows(report.depreciation)
      .filter(isRecord)
      .map(row => ({
        slug: text(row.slug),
        brand: text(row.brand),
        model: text(row.model),
        adverts: count(row.adverts),
        annualDrop:
          typeof row.annualDrop === 'number' && Number.isFinite(row.annualDrop)
            ? row.annualDrop
            : 0,
        points: rows(row.points)
          .filter(isRecord)
          .map(point => ({
            year: count(point.year),
            adverts: count(point.adverts),
            medianUsd: money(point.medianUsd) ?? 0,
          }))
          .filter(point => point.year > 0 && point.medianUsd > 0),
      }))
      // Una recta sobre un solo punto no es una pendiente: sin dos años medidos no se publica.
      .filter(row => row.model !== '' && row.points.length >= 2 && row.annualDrop > 0),
    budgets: rows(report.budgets)
      .filter(isRecord)
      .map(row => ({
        maxUsd: money(row.maxUsd) ?? 0,
        adverts: count(row.adverts),
        models: rows(row.models)
          .filter(isRecord)
          .map(model => ({
            slug: text(model.slug),
            brand: text(model.brand),
            model: text(model.model),
            adverts: count(model.adverts),
          }))
          .filter(model => model.model !== '' && model.adverts > 0),
      }))
      .filter(row => row.maxUsd > 0 && row.adverts > 0),
    caveats: rows(report.caveats)
      .map(text)
      .filter(line => line !== '')
      .slice(0, 12),
  }
}

/** `12,4 %` a partir de una fracción. `digits` para las columnas que no necesitan el decimal. */
export function motoReportPercent(fraction: number, digits = 1): string {
  if (!Number.isFinite(fraction)) return '—'
  return `${(fraction * 100).toLocaleString('es-UY', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} %`
}

/** Las etiquetas de las filas `sin-dato`, que esta página publica en vez de filtrarlas. */
export const MOTO_REPORT_NO_DATA_LABEL = 'Sin dato'

/**
 * El modelo que MENOS pierde por año y el que más, de los que tienen pendiente medida.
 *
 * El informe llega ordenado por el job, pero esta página no puede depender de ese orden: si un día
 * cambia, la frase «el que mejor aguanta el valor» diría lo contrario de lo que muestra la tabla.
 */
export function motoReportDepreciationEdges(rowsIn: readonly MotoReportDepreciation[]): {
  keeps: MotoReportDepreciation[]
  loses: MotoReportDepreciation[]
} {
  const sorted = [...rowsIn].sort(
    (a, b) => a.annualDrop - b.annualDrop || a.model.localeCompare(b.model, 'es-UY')
  )
  return { keeps: sorted.slice(0, 8), loses: [...sorted].reverse().slice(0, 8) }
}
