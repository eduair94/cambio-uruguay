// La página de una MARCA y la de un LOCAL de /descuentos-con-tarjeta-uruguay: la aritmética que
// comparten la ruta del servidor, las dos páginas y los tests.
//
// POR QUÉ UNA FILA POR EMISOR Y MEDIO DE PAGO. El catálogo guarda un beneficio por emisor con dos
// textos (crédito y débito). Quien mira la tabla tiene UNA tarjeta en la mano ("Itaú débito"), así
// que la unidad que contesta es emisor + medio de pago, y la tarjeta guardada del visitante se
// compara contra esa misma clave.
//
// EL PORCENTAJE SÓLO ORDENA, NUNCA SE PUBLICA. El texto del emisor va tal cual ("hasta 30% Off" y
// "30% de descuento" no son lo mismo, ver utils/bankosBrands.ts). Leer la cifra más alta del texto
// sirve para poner arriba lo que más promete; la página sigue mostrando la frase entera.
//
// EL DESCUENTO ES DE LA MARCA, NO DEL LOCAL (utils/bankosNearby.ts, punto 1): un local del
// catálogo no trae banco ni beneficio. La página de un local repite la tabla de su marca y lo dice.
//
// PURE (sin Vue, sin I/O).

import { BANKOS_BANK_BY_ID, BANKOS_CARDS, dayRestrictionLabel, weekdaysNamedIn } from './bankos'
import { joinNames } from './bankosHub'
import { distanceMeters } from './bankosNearby'

/** El beneficio de un emisor sobre una marca, como lo devuelven las rutas de marca y de local. */
export interface BrandIssuerOffer {
  bankId: string
  bankName: string
  color: string
  /** Texto del emisor sin tocar; null si no publica beneficio con ese medio de pago. */
  credit: string | null
  debit: string | null
  /** Días ISO (1 = lunes … 7 = domingo); null = el catálogo no declara restricción. */
  days: number[] | null
  /** De dónde sale el beneficio. Ausente = Bankos. */
  source?: 'kingui' | 'both'
  /** La fuente no dice si es crédito o débito: va en los dos, sin confirmar. */
  kindUnconfirmed?: boolean
  /** La fuente no dice qué días rige: `days` null no afirma «todos los días». */
  daysUnconfirmed?: boolean
}

export type IssuerKind = 'credit' | 'debit'

export interface IssuerRow {
  /** `<bankId>_<kind>`: estable, y es el id de la tarjeta del catálogo cuando existe. */
  id: string
  bankId: string
  bankName: string
  color: string
  kind: IssuerKind
  kindLabel: string
  text: string
  days: number[] | null
  daysLabel: string
  /** La cifra más alta que nombra el texto, sólo para ordenar. */
  bestPct: number | null
  /** Id de la tarjeta del catálogo (`itau_debit`), o null si el emisor no la ofrece suelta. */
  cardId: string | null
}

/**
 * Ids de locales del catálogo: `farmashop-001`. Se valida la forma antes de gastar una lectura.
 * El id lleva el nombre de la marca tal cual lo escribe Bankos, con sus signos: `guapa!-001`,
 * `pet+-001`, `bbcburger&sushi-001`, `farmaciaasociacionespañola-001`, `100%artesanal-001` (72
 * locales de 14 marcas el 21/12/2026). Por eso se excluye sólo lo que rompe una ruta o la lista de
 * `/api/bankos/addresses` (barra, `?`, `#`, contrabarra, coma, espacios y controles), no se exige
 * ASCII: con la forma vieja esos locales eran 404 aunque el sitemap y la ficha de la marca los
 * enlazaban.
 */
export const BANKOS_LOCATION_ID_RE = /^[\p{L}\p{N}][^\s/?#\\,\p{Cc}]{0,119}$/u

export const BANKOS_HUB_PATH = '/descuentos-con-tarjeta-uruguay'
export const bankosBrandPath = (slug: string): string => `${BANKOS_HUB_PATH}/marca/${slug}`
export const bankosLocationPath = (locationId: string): string =>
  `${BANKOS_HUB_PATH}/local/${encodeURIComponent(locationId)}`

/** "Cómo llegar" en Google Maps, con el destino en el punto del catálogo. */
export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
}

/** "-34,9175, -56,1590": cuatro decimales son ~10 m, más de lo que el catálogo sostiene. */
export function coordsLabel(lat: number, lng: number): string {
  const f = (n: number) => n.toFixed(4).replace('.', ',')
  return `${f(lat)}; ${f(lng)}`
}

/**
 * La cifra más alta del texto ("10% todos los días y 25% en seleccionados" → 25). Null si no
 * nombra ningún porcentaje plausible: un "2x1" o "cuotas sin recargo" no se convierten en número.
 */
export function bestPercent(text: string | null | undefined): number | null {
  if (!text) return null
  let best: number | null = null
  for (const m of String(text).matchAll(/(\d{1,3}(?:[.,]\d+)?)\s*%/g)) {
    const n = Number(m[1]!.replace(',', '.'))
    if (!Number.isFinite(n) || n <= 0 || n > 100) continue
    if (best === null || n > best) best = n
  }
  return best
}

/** Cómo se llama el medio de pago de ese emisor: Mercado Pago es QR, Prex es una prepaga. */
export function issuerKindLabel(bankId: string, kind: IssuerKind): string {
  if (kind === 'credit') return 'Crédito'
  const unique = BANKOS_BANK_BY_ID[bankId]?.unique
  if (unique === 'QR') return 'QR'
  if (unique === 'Tarjeta') return 'Tarjeta'
  return 'Débito'
}

export function cardIdFor(bankId: string, kind: IssuerKind): string | null {
  return BANKOS_CARDS.find(c => c.bankId === bankId && c.type === kind)?.id ?? null
}

/**
 * Una fila por emisor y medio de pago, lo que más promete primero.
 *
 * Orden: cifra más alta (las que no nombran porcentaje van después), después el nombre del emisor,
 * crédito antes que débito. Estable: no depende del orden en que llegó el catálogo.
 */
export function issuerRows(offers: readonly BrandIssuerOffer[]): IssuerRow[] {
  const rows: IssuerRow[] = []
  for (const offer of offers) {
    for (const kind of ['credit', 'debit'] as const) {
      const text = (offer[kind] ?? '').trim()
      if (!text) continue
      // Sin días del catálogo, los que nombra ESTE texto: «Todos los días» al lado de «20% con
      // crédito OCA los viernes» se contradecía en la misma fila (21/12/2026).
      const textDays = offer.days?.length ? null : weekdaysNamedIn(text)
      const days = textDays ?? offer.days
      rows.push({
        id: `${offer.bankId}_${kind}`,
        bankId: offer.bankId,
        bankName: offer.bankName,
        color: offer.color,
        kind,
        kindLabel: issuerKindLabel(offer.bankId, kind),
        text,
        days,
        daysLabel: daysLabel(days, offer.daysUnconfirmed && !textDays),
        bestPct: bestPercent(text),
        cardId: cardIdFor(offer.bankId, kind),
      })
    }
  }
  return rows.sort(
    (a, b) =>
      (b.bestPct ?? -1) - (a.bestPct ?? -1) ||
      a.bankName.localeCompare(b.bankName, 'es') ||
      (a.kind === b.kind ? 0 : a.kind === 'credit' ? -1 : 1)
  )
}

/**
 * "Todos los días" cuando no hay restricción; si no, "Solo miércoles, sábado y domingo". Cuando la
 * fuente no publica los días (`unconfirmed`) no se afirma ninguna de las dos cosas.
 */
export function daysLabel(days: number[] | null | undefined, unconfirmed = false): string {
  const label = dayRestrictionLabel(days)
  if (!label) return unconfirmed ? 'Días sin confirmar' : 'Todos los días'
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** Las filas que coinciden con las tarjetas que el visitante guardó en el mapa. */
export function rowsForCards(rows: readonly IssuerRow[], cardIds: readonly string[]): IssuerRow[] {
  const mine = new Set(cardIds)
  return rows.filter(r => r.cardId && mine.has(r.cardId))
}

// ── Comercios parecidos ─────────────────────────────────────────────────

export interface SimilarCandidate {
  brandId: string
  slug: string
  name: string
  categories: string[]
  locations: number
  rating: number | null
  bankIds: string[]
}

export interface SimilarBrand {
  slug: string
  name: string
  locations: number
  rating: number | null
  /** Emisores en común con la marca de la página. */
  shared: number
  banks: Array<{ bankId: string; bankName: string; color: string }>
}

/**
 * Hasta `limit` marcas del mismo rubro, primero las que descuentan los MISMOS emisores (quien
 * llegó con su tarjeta quiere otra marca donde le sirva la misma), y dentro de eso las mejor
 * calificadas. Si no alcanzan, completa con el resto del rubro.
 */
export function similarBrands(
  target: { brandId: string; categories: readonly string[]; bankIds: readonly string[] },
  candidates: readonly SimilarCandidate[],
  limit = 6
): SimilarBrand[] {
  const category = target.categories[0]
  if (!category) return []
  const targetBanks = new Set(target.bankIds)
  return candidates
    .filter(c => c.brandId !== target.brandId && c.categories.includes(category))
    .map(c => ({ c, shared: c.bankIds.filter(id => targetBanks.has(id)).length }))
    .sort(
      (a, b) =>
        Number(b.shared > 0) - Number(a.shared > 0) ||
        (b.c.rating ?? -1) - (a.c.rating ?? -1) ||
        b.c.locations - a.c.locations ||
        a.c.name.localeCompare(b.c.name, 'es')
    )
    .slice(0, limit)
    .map(({ c, shared }) => ({
      slug: c.slug,
      name: c.name,
      locations: c.locations,
      rating: c.rating,
      shared,
      banks: c.bankIds.map(bankId => ({
        bankId,
        bankName: BANKOS_BANK_BY_ID[bankId]?.name ?? bankId,
        color: BANKOS_BANK_BY_ID[bankId]?.color ?? '#666666',
      })),
    }))
}

// ── Otros descuentos cerca de un local ──────────────────────────────────

export interface CatalogPoint {
  locationId: string
  brandId: string
  lat: number
  lng: number
}

export interface NearbyLocation {
  brandId: string
  locationId: string
  distanceM: number
}

/**
 * El local más cercano de cada OTRA marca dentro del radio, por cercanía. Una marca aparece una
 * vez: en un shopping hay tres locales de la misma cadena y la pregunta es "qué más hay", no
 * "cuántos hay". Desempate por id para que la lista no se reordene sola.
 */
export function nearbyOtherBrands(
  origin: { lat: number; lng: number; brandId: string },
  points: Iterable<CatalogPoint>,
  radiusM = 1000,
  limit = 6
): NearbyLocation[] {
  const best = new Map<string, NearbyLocation>()
  for (const p of points) {
    if (p.brandId === origin.brandId) continue
    if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) continue
    const d = distanceMeters(origin.lat, origin.lng, p.lat, p.lng)
    if (d > radiusM) continue
    const prev = best.get(p.brandId)
    if (!prev || d < prev.distanceM || (d === prev.distanceM && p.locationId < prev.locationId)) {
      best.set(p.brandId, { brandId: p.brandId, locationId: p.locationId, distanceM: d })
    }
  }
  return [...best.values()]
    .sort((a, b) => a.distanceM - b.distanceM || a.locationId.localeCompare(b.locationId))
    .slice(0, limit)
    .map(n => ({ ...n, distanceM: Math.round(n.distanceM) }))
}

// ── Dirección legible ───────────────────────────────────────────────────

/**
 * "Agr. Francisco Ros 2721, 11300 Montevideo, Departamento de Montevideo, Uruguay" →
 * "Agr. Francisco Ros 2721, Montevideo". Sin país, sin código postal y sin repetir el
 * departamento cuando es la misma ciudad.
 */
export function shortAddress(formatted: string | null | undefined): string | null {
  if (!formatted) return null
  const parts = String(formatted)
    .split(',')
    .map(p => p.trim())
    .filter(Boolean)
    .filter(p => !/^uruguay$/i.test(p))
    .map(p => p.replace(/^\d{5}\s+/, '').replace(/\s+\d{5}$/, ''))
    .map(p => p.replace(/^Departamento de\s+/i, ''))
    .filter(p => !/^\d+$/.test(p) && !/^[A-Z0-9]{4}\+[A-Z0-9]{2,}/.test(p))
  const out: string[] = []
  for (const part of parts) {
    if (!out.some(o => o.localeCompare(part, 'es', { sensitivity: 'base' }) === 0)) out.push(part)
  }
  return out.length ? out.join(', ') : null
}

/** Una URL externa de la ficha de la marca, sólo http(s). Un handle de Instagram se vuelve URL. */
export function safeExternalUrl(value: string | null | undefined): string | null {
  const v = String(value ?? '').trim()
  if (!v) return null
  if (/^https?:\/\//i.test(v)) return v
  return null
}

export function instagramUrl(value: string | null | undefined): string | null {
  const v = String(value ?? '').trim()
  if (!v) return null
  if (/^https?:\/\//i.test(v)) return v
  const handle = v.replace(/^@/, '')
  return /^[\w.]{1,30}$/.test(handle) ? `https://www.instagram.com/${handle}/` : null
}

/** "4,1" — una coma, un decimal. */
export function ratingLabel(rating: number | null | undefined): string | null {
  if (typeof rating !== 'number' || !Number.isFinite(rating) || rating <= 0) return null
  return rating.toFixed(1).replace('.', ',')
}

/** "a 120 m" / "a 1,2 km". */
export function metersLabel(m: number): string {
  if (m < 1000) return `a ${Math.round(m)} m`
  return `a ${(m / 1000).toFixed(1).replace('.', ',')} km`
}

// ── Qué es el comercio (GET /api/bankos/brand-info/<brandId>) ───────────

export interface BankosBrandInfoImage {
  url: string
  sourceUrl: string
  sourceName: string
}

/** Lo que el job del backend averiguó del comercio, desde su propio sitio. */
export interface BankosBrandInfo {
  brandId: string
  name: string
  summary: string | null
  description: string | null
  tags: string[]
  website: string | null
  instagram: string | null
  images: BankosBrandInfoImage[]
  address: string | null
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)

/**
 * La ficha del comercio, o null si todavía no se investigó (404, `summary: null` o una respuesta
 * con otra forma). La ruta la escribe otro proceso: acá se lee a la defensiva, y una foto sin URL
 * https o sin su fuente no se muestra — la atribución es la condición para enlazarla.
 */
export function sanitizeBrandInfo(raw: unknown): BankosBrandInfo | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const summary = str(r.summary)
  if (!summary) return null
  const images = (Array.isArray(r.images) ? r.images : [])
    .map(i => i as Record<string, unknown>)
    .filter(
      i =>
        typeof i?.url === 'string' &&
        /^https:\/\//i.test(i.url) &&
        typeof i.sourceUrl === 'string' &&
        /^https?:\/\//i.test(i.sourceUrl) &&
        !!str(i.sourceName)
    )
    .map(i => ({
      url: String(i.url),
      sourceUrl: String(i.sourceUrl),
      sourceName: str(i.sourceName)!,
    }))
  return {
    brandId: str(r.brandId) ?? '',
    name: str(r.name) ?? '',
    summary,
    description: str(r.description),
    tags: (Array.isArray(r.tags) ? r.tags : []).map(str).filter((t): t is string => !!t),
    website: safeExternalUrl(str(r.website)),
    instagram: instagramUrl(str(r.instagram)),
    images,
    address: str(r.address),
  }
}

// ── El local de la marca más cerca de quien mira ──────────────────────────

/**
 * Los locales de una marca del más cercano al más lejano de `here`, cada uno con su distancia.
 * Desempate por id, como `nearbyOtherBrands`, para que dos locales a la misma distancia no se
 * reordenen solos. La posición no se guarda ni viaja: la cuenta se hace en el navegador.
 */
export function pointsByDistance<P extends { locationId: string; lat: number; lng: number }>(
  points: readonly P[],
  here: { lat: number; lng: number }
): Array<P & { distanceM: number }> {
  return points
    .map(p => ({ ...p, distanceM: distanceMeters(here.lat, here.lng, p.lat, p.lng) }))
    .sort((a, b) => a.distanceM - b.distanceM || a.locationId.localeCompare(b.locationId))
}

/**
 * Quién da el descuento, con su medio de pago, para el aviso «Con tus tarjetas no hay descuento».
 * Decía «Sí lo dan Santander, BROU» a quien tenía BROU débito guardada, y Farmashop sólo descuenta
 * con BROU crédito: parecía que el aviso se equivocaba (21/12/2026). Un emisor que la fuente no
 * aclara si es crédito o débito va sin medio de pago.
 */
export function issuersWithKinds(offers: readonly BrandIssuerOffer[]): string {
  const byBank = new Map<
    string,
    { name: string; credit: boolean; debit: boolean; unsure: boolean }
  >()
  for (const o of offers) {
    const entry = byBank.get(o.bankId) ?? {
      name: o.bankName,
      credit: false,
      debit: false,
      unsure: false,
    }
    entry.credit ||= o.credit !== null
    entry.debit ||= o.debit !== null
    entry.unsure ||= o.kindUnconfirmed === true
    byBank.set(o.bankId, entry)
  }
  return issuerKindsLabel([...byBank.values()])
}

/** «Santander (crédito y débito) y BROU (crédito)»: un emisor por entrada, con su medio de pago. */
export function issuerKindsLabel(
  issuers: ReadonlyArray<{ name: string; credit: boolean; debit: boolean; unsure?: boolean }>
): string {
  return joinNames(
    issuers.map(b => {
      if (b.unsure || (!b.credit && !b.debit)) return b.name
      const kinds = b.credit && b.debit ? 'crédito y débito' : b.credit ? 'crédito' : 'débito'
      return `${b.name} (${kinds})`
    })
  )
}
