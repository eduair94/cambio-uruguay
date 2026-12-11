// «¿Vale lo que te piden?» para un auto que NO está en el directorio: el que te ofrecen por
// WhatsApp, en la vereda o en un aviso de otra página. Es la segunda mitad de
// /cuanto-vale-mi-auto-uruguay (la primera, cuánto pedir por el tuyo, vive en `carsValuation.ts`).
//
// No hay un análisis nuevo acá: se arma un aviso SINTÉTICO con lo que la persona escribió (modelo,
// año, km y el precio que le piden) y se le pasa a `buildCarInsight`, el mismo análisis que la
// ficha de cada aviso del directorio muestra bajo «¿Vale lo que piden?». Así un Gol 2015 a
// US$ 9.000 recibe el mismo veredicto, contra los mismos avisos limpios, lo haya publicado alguien
// en Mercado Libre o te lo estén ofreciendo en la puerta.
//
// Lo que este archivo sí agrega es lo que un aviso real ya trae resuelto y un formulario no:
// validar lo que llega por la URL, elegir qué avisos mostrar como comparables y decir desde qué
// precio se calculó todo cuando la persona no puso ninguno.
import { carInsightClean, carInsightTrustedKm, type CarInsight } from './carInsight'
import { CAR_FUELS } from './cars'
import type {
  PublicCarDealerOffer,
  PublicCarFuel,
  PublicCarListing,
  PublicCarMarketRow,
  PublicCarMarketSnapshot,
} from './carsPublic'
import {
  carValuationRowKey,
  carValuationVersions,
  type CarValuationEstimate,
} from './carsValuation'

/** Menos que esto no es el precio de un auto: es una seña, una cuota o un error de tipeo. */
export const CAR_APPRAISAL_MIN_PRICE_USD = 300
export const CAR_APPRAISAL_MAX_PRICE_USD = 500_000
/** Cuántos avisos parecidos se muestran debajo del resultado. */
export const CAR_APPRAISAL_COMPARABLES = 8

export interface CarAppraisalQuery {
  brand: string
  model: string
  year: number | null
  km: number | null
  /** El precio que te piden, en dólares. */
  priceUsd: number | null
  /** `trim|engine|transmission` de una fila de la cohorte. */
  version: string
  fuel: PublicCarFuel | null
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '')
const slug = (value: unknown): string =>
  text(value)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 80)
const whole = (value: unknown, min: number, max: number): number | null => {
  const raw = text(value)
  const parsed = Number(raw.replace(/\D/g, ''))
  return raw && Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null
}

/**
 * Lo que llega por la URL, acotado. Una sola función para la página y para el endpoint: si cada uno
 * validara por su lado, un precio que la página acepta podría volver sin análisis del servidor.
 */
export function normalizeCarAppraisalQuery(
  input: Record<string, unknown>,
  nowYear: number = new Date().getUTCFullYear()
): CarAppraisalQuery {
  const fuel = text(input.combustible)
  return {
    brand: slug(input.marca),
    model: slug(input.modelo),
    year: whole(input.anio, 1970, nowYear + 1),
    km: whole(input.km, 0, 1_500_000),
    priceUsd: whole(input.precio, CAR_APPRAISAL_MIN_PRICE_USD, CAR_APPRAISAL_MAX_PRICE_USD),
    version: text(input.version).slice(0, 80),
    fuel: CAR_FUELS.find(item => item === fuel) ?? null,
  }
}

/** La consulta como va en la URL: sólo lo que la persona completó. */
export function carAppraisalQueryParams(query: CarAppraisalQuery): Record<string, string> {
  const params: Record<string, string> = {}
  if (query.brand) params.marca = query.brand
  if (query.model) params.modelo = query.model
  if (query.year !== null) params.anio = String(query.year)
  if (query.km !== null) params.km = String(query.km)
  if (query.priceUsd !== null) params.precio = String(query.priceUsd)
  if (query.version) params.version = query.version
  if (query.fuel) params.combustible = query.fuel
  return params
}

/** La fila de versión que la persona eligió, si ese año tiene cohorte propia. */
export const carAppraisalVersionRow = (
  market: PublicCarMarketSnapshot,
  year: number,
  version: string
): PublicCarMarketRow | null =>
  (version
    ? carValuationVersions(market, year).find(row => carValuationRowKey(row) === version)
    : null) ?? null

/**
 * El aviso sintético: lo que `buildCarInsight` necesita de un auto, con lo que se sabe y nada más.
 * La `key` vacía no coincide con ningún aviso real, así que ningún par queda excluido por error, y
 * sin marcas ni riesgos declarados se compara como un auto limpio — que es lo que la persona cree
 * que le están vendiendo; la página le recuerda que pregunte.
 */
export function carAppraisalSubject(
  market: Pick<PublicCarMarketSnapshot, 'slug' | 'brand' | 'model' | 'brandSlug' | 'modelSlug'>,
  request: { year: number; km: number | null; fuel: PublicCarFuel | null },
  version: PublicCarMarketRow | null,
  priceUsd: number
): PublicCarListing {
  return {
    key: '',
    source: 'mercadolibre',
    sourceName: '',
    brand: market.brand,
    brandSlug: market.brandSlug,
    model: market.model,
    modelSlug: market.modelSlug,
    marketSlug: market.slug,
    title: `${market.brand} ${market.model} ${request.year}`,
    year: request.year,
    km: request.km,
    price: priceUsd,
    listedPrice: null,
    currency: 'USD',
    priceUsd,
    priceConverted: false,
    currencyInferred: false,
    transmission: version?.transmission ?? null,
    fuel: request.fuel,
    fuelEconomy: null,
    body: null,
    doors: null,
    color: null,
    dimensions: null,
    size: null,
    modelFacts: null,
    safety: null,
    engine: version?.engine ?? null,
    trim: version?.trim ?? null,
    department: null,
    neighborhood: null,
    sellerType: null,
    dealerName: null,
    picture: null,
    pictureCount: null,
    pictures: [],
    permalink: '',
    firstSeen: '',
    lastSeen: '',
    priceDrop: null,
    flags: [],
    risks: [],
    opportunity: null,
    reference: null,
    specs: null,
  }
}

/**
 * Los avisos más parecidos al auto pedido, para mirar: mismo modelo, primero el mismo año, después
 * los km más cercanos. Sólo avisos limpios (un chocado a mitad de precio no es un comparable), y
 * los que traen km de relleno van al final de su año en vez de ganar por «cercanos».
 */
export function carAppraisalComparables(
  peers: readonly PublicCarListing[],
  subject: Pick<PublicCarListing, 'year' | 'km' | 'trim'>,
  nowYear: number,
  limit: number = CAR_APPRAISAL_COMPARABLES
): PublicCarListing[] {
  const subjectKm =
    subject.km === null
      ? null
      : carInsightTrustedKm({ km: subject.km, year: subject.year }, nowYear)
  const kmGap = (peer: PublicCarListing): number => {
    const km = carInsightTrustedKm(peer, nowYear)
    return subjectKm === null || km === null ? Number.MAX_SAFE_INTEGER : Math.abs(km - subjectKm)
  }
  const sameTrim = (peer: PublicCarListing): number =>
    subject.trim && peer.trim === subject.trim ? 0 : 1
  return peers
    .filter(carInsightClean)
    .sort(
      (a, b) =>
        Math.abs(a.year - subject.year) - Math.abs(b.year - subject.year) ||
        sameTrim(a) - sameTrim(b) ||
        kmGap(a) - kmGap(b) ||
        a.priceUsd - b.priceUsd ||
        a.key.localeCompare(b.key)
    )
    .slice(0, limit)
}

export interface CarAppraisalResponse {
  /** El auto que se analizó, armado con lo que la persona escribió. */
  subject: PublicCarListing
  /**
   * Sobre qué precio se calculó: `pedido` es el que la persona escribió; `estimado` es la mediana
   * del tasador, y entonces NO hay veredicto de precio (compararía el mercado contra sí mismo).
   */
  priceFrom: 'pedido' | 'estimado'
  estimate: CarValuationEstimate | null
  cohort: PublicCarMarketRow | null
  market: { slug: string; brand: string; model: string; listings: number }
  /** null si el análisis no llegó a tiempo: la página sigue mostrando el rango. */
  insight: CarInsight | null
  /**
   * Lo que pagaría una automotora (utils/carDealerOffer.ts), sin fotos revisadas; null si el año no
   * junta avisos. Sin precio pedido, la distancia se mide contra el valor de mercado.
   */
  dealerOffer: PublicCarDealerOffer | null
  comparables: PublicCarListing[]
}
