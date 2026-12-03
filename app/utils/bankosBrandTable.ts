/**
 * La tabla de marcas con descuento de las páginas de emisor y de rubro
 * (`components/bankos/BrandDiscountTable.vue`): qué fila pasa los filtros y qué se dice de ella.
 *
 * POR QUÉ EXISTE. Hasta el 2026-12-01 esas páginas listaban cientos de marcas en un `<ul>` por
 * rubro («6 locales · también con débito», 223 renglones en Itaú, 566 en Restaurantes): el dueño,
 * en el teléfono, no podía buscar un comercio por nombre ni quedarse con un rubro. Y con el nombre
 * solo no se sabe QUÉ es el local («si no conozco el local, ¿cómo sé si me conviene?»), así que la
 * fila dice además de qué se trata: el resumen del catálogo cuando lo hay, si no el rubro y las
 * palabras clave que el catálogo trae para la marca.
 *
 * Todo es puro para poder testearlo sin montar Vuetify (`tests/unit/bankosBrandTable.test.ts`).
 */
import type { BrandOffer, BrandRow } from './bankosBrands'

/**
 * Una fila tal como la manda `/api/bankos/brands`. `summary`, `tags`, `keywords`, `rating` y
 * `otherBankIds` son opcionales: los suma el servidor cuando los tiene (`summary` y `tags` salen
 * del job currency-bankos-brands, utils/bankosBrandSummary.ts), y la tabla funciona igual sin ellos.
 */
export interface BrandTableRow extends BrandRow {
  pageSlug: string | null
  /** Una línea en castellano que dice qué es el comercio (~140 caracteres). */
  summary?: string | null
  /** Hasta cuatro etiquetas de qué vende («hamburguesas», «delivery»). */
  tags?: string[] | null
  /** Términos de búsqueda que el catálogo trae para la marca. */
  keywords?: string[] | null
  /** Calificación promedio de la marca, 0–5. 0 o ausente = sin dato. */
  rating?: number | null
  /** Otros emisores que descuentan en esta misma marca (fuera del recorte de la página). */
  otherBankIds?: string[] | null
}

export type CardKind = 'credito' | 'debito' | 'ambos'

export const CARD_KINDS: readonly CardKind[] = Object.freeze(['credito', 'debito', 'ambos'])

export interface BrandFilters {
  /** Texto libre: nombre, resumen, palabras clave y rubro. */
  q?: string
  /** Categoría exacta del catálogo (la primera de la marca). */
  rubro?: string | null
  tipo?: CardKind | null
  /** Sólo las ofertas de este emisor (página de rubro). */
  emisor?: string | null
}

/** Minúsculas y sin tildes: «hamburguesería» se encuentra escribiendo «hamburgueseria». */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

/** La categoría con la que se agrupa una marca: la primera del catálogo, como hacía la lista. */
export function primaryCategory(row: Pick<BrandRow, 'categories'>): string {
  return row.categories[0] ?? 'Otros'
}

/** Las ofertas que cuentan para los filtros: las del emisor elegido, o todas. */
export function offersFor(row: BrandRow, emisor?: string | null): BrandOffer[] {
  return emisor ? row.offers.filter(offer => offer.bankId === emisor) : row.offers
}

export function hasCredit(offers: readonly BrandOffer[]): boolean {
  return offers.some(offer => offer.credit >= 0)
}

export function hasDebit(offers: readonly BrandOffer[]): boolean {
  return offers.some(offer => offer.debit >= 0)
}

export function matchesKind(offers: readonly BrandOffer[], tipo: CardKind | null | undefined) {
  if (!tipo) return offers.length > 0
  if (tipo === 'credito') return hasCredit(offers)
  if (tipo === 'debito') return hasDebit(offers)
  return hasCredit(offers) && hasDebit(offers)
}

/** El texto contra el que busca la caja: todo lo que la fila dice de la marca. */
export function searchHaystack(row: BrandTableRow, categoryLabel = ''): string {
  return normalizeText(
    [
      row.name,
      row.summary ?? '',
      (row.tags ?? []).join(' '),
      (row.keywords ?? []).join(' '),
      row.categories.join(' '),
      categoryLabel,
    ].join(' ')
  )
}

/**
 * Las filas que pasan los filtros, en el orden en que llegaron (el orden lo pone la tabla).
 * Cada palabra de la búsqueda tiene que aparecer en algún lado: «pizza pocitos» no exige la frase.
 */
export function filterBrandRows<T extends BrandTableRow>(
  rows: readonly T[],
  filters: BrandFilters,
  categoryLabel: (category: string) => string = category => category
): T[] {
  const words = normalizeText(filters.q ?? '')
    .split(/\s+/)
    .filter(Boolean)
  return rows.filter(row => {
    if (filters.rubro && primaryCategory(row) !== filters.rubro) return false
    if (!matchesKind(offersFor(row, filters.emisor), filters.tipo)) return false
    if (!words.length) return true
    const haystack = searchHaystack(row, categoryLabel(primaryCategory(row)))
    return words.every(word => haystack.includes(word))
  })
}

/** Cuántas marcas hay por rubro, de mayor a menor (y alfabético en el empate). */
export function countByCategory(
  rows: readonly BrandRow[],
  label: (category: string) => string = category => category
): { category: string; label: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const category = primaryCategory(row)
    counts.set(category, (counts.get(category) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([category, count]) => ({ category, label: label(category), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es'))
}

/** «★ 4,6», o vacío sin calificación. */
export function ratingLabel(rating: number | null | undefined): string {
  if (!rating || !Number.isFinite(rating) || rating <= 0) return ''
  return `★ ${rating.toLocaleString('es-UY', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`
}

/** Las palabras que dicen qué vende: etiquetas de la ficha y palabras clave del catálogo. */
export function brandTerms(row: BrandTableRow, max = 4): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of [...(row.tags ?? []), ...(row.keywords ?? [])]) {
    const word = raw.trim()
    const key = normalizeText(word)
    if (!word || seen.has(key)) continue
    seen.add(key)
    out.push(word)
    if (out.length >= max) break
  }
  return out
}

/**
 * La segunda línea de la fila: qué es el comercio, al lado de su rubro.
 *
 * En la página de un emisor la línea arranca por el rubro (la tabla no tiene columna de rubro) y
 * sigue con el resumen o, sin él, con hasta cuatro etiquetas («Restaurantes · chivito,
 * milanesa»). En la de un rubro (`context`) ese rubro ya está en el título de la página y
 * repetirlo en cada fila es ruido: va el resumen, o los OTROS rubros de la marca y sus etiquetas.
 * La calificación, si existe, al final.
 */
export function brandDescription(
  row: BrandTableRow,
  label: (category: string) => string = category => category,
  context?: string | null
): string {
  const summary = row.summary?.trim() ?? ''
  const terms = brandTerms(row).join(', ')
  const parts = context
    ? summary
      ? [summary]
      : [
          row.categories
            .filter(category => category !== context)
            .slice(0, 2)
            .map(label)
            .join(' y '),
          terms,
        ]
    : [label(primaryCategory(row)), summary || terms]
  parts.push(ratingLabel(row.rating))
  return parts.filter(Boolean).join(' · ')
}

/** Lee un filtro de la query (`?tipo=debito`), descartando lo que no es un valor válido. */
export function readKind(value: unknown): CardKind | null {
  const text = Array.isArray(value) ? value[0] : value
  return CARD_KINDS.includes(text as CardKind) ? (text as CardKind) : null
}

export function readText(value: unknown, max = 80): string {
  const text = Array.isArray(value) ? value[0] : value
  return typeof text === 'string' ? text.trim().slice(0, max) : ''
}

/**
 * Filas por página: todas cuando entran en una (así el HTML del servidor trae cada enlace a la
 * página de la marca), de a 25 cuando no — 566 filas apiladas en un teléfono son 566 tarjetas.
 */
export const ALL_ROWS_UP_TO = 60
export const ROWS_PER_PAGE = 25

export function rowsPerPage(total: number): number {
  return total <= ALL_ROWS_UP_TO ? -1 : ROWS_PER_PAGE
}
