// «¿Y con otra tarjeta?»: la búsqueda del mapa de /descuentos-con-tarjeta-uruguay sobre el catálogo
// entero, para cuando las tarjetas elegidas no dan nada.
//
// El mapa sólo baja los locales de las tarjetas elegidas (pedir el catálogo entero son ~3 MB), así
// que con Itaú buscar «farmashop» daba «Ningún comercio con estos filtros» y la única salida era
// «Sacar «farmashop»»: nada decía que Farmashop sí descuenta con BROU y Santander (medido en
// producción el 21/12/2026). Esta reducción, pura para testearla, es lo que contesta esa pregunta
// desde /api/bankos/brand-search con unas pocas marcas en vez del catálogo.
import { BANKOS_BANKS, BANKOS_CARD_BY_ID } from './bankos'
import { editDistance } from './editDistance'
import {
  foldSearchText,
  isNonTextToken,
  searchCardKinds,
  searchIssuers,
  type CardKind,
  matchesSearch,
  SEARCH_SYNONYMS,
  searchHaystack,
  searchTokens,
  type SearchHaystack,
} from './bankosSearch'

export interface BrandSearchRow {
  brandId: string
  name: string
  categories: string[]
  locations: number
  /** `credit`/`debit`: índice del texto de ese medio de pago, -1 si el emisor no lo publica;
   * ausentes = no se sabe, vale para los dos. */
  offers: ReadonlyArray<{ bankId: string; credit?: number; debit?: number }>
  pageSlug: string | null
  summary?: string | null
  tags?: readonly string[]
}

export interface BrandSearchHit {
  brandId: string
  name: string
  /** La página de la marca, o null si no tiene (sólo las marcas de Bankos con ≥ 4 locales o 2 emisores). */
  pageSlug: string | null
  /** Los emisores que descuentan en la marca, en el orden del catálogo. */
  bankIds: string[]
  /** Con qué medio de pago descuenta cada uno: quien tiene BROU débito necesita leer «BROU
   * (crédito)», no «BROU», para entender por qué su mapa no la muestra. */
  kinds: Array<{ bankId: string; credit: boolean; debit: boolean }>
  locations: number
}

type Kind = CardKind

function offerHas(offer: BrandSearchRow['offers'][number], kind: Kind): boolean {
  if (offer.credit === undefined && offer.debit === undefined) return true
  return (offer[kind] ?? -1) >= 0
}

/**
 * Qué esconde el mapa de quien eligió `exclude`: un id de tarjeta («brou_debit») saca sólo las
 * marcas donde ESE medio de pago descuenta, como el mapa (`flattenForCards`); un emisor pelado
 * («brou», lo que mandaba la página antes) saca todas las suyas.
 */
function excluderOf(exclude: readonly string[]) {
  const banks = new Set<string>()
  const cards = new Map<string, Set<Kind>>()
  for (const id of exclude) {
    const card = BANKOS_CARD_BY_ID[id]
    if (!card) {
      banks.add(id)
      continue
    }
    const set = cards.get(card.bankId) ?? new Set<Kind>()
    set.add(card.type)
    cards.set(card.bankId, set)
  }
  return (row: BrandSearchRow) =>
    row.offers.some(offer => {
      if (banks.has(offer.bankId)) return true
      const kinds = cards.get(offer.bankId)
      return !!kinds && [...kinds].some(kind => offerHas(offer, kind))
    })
}

export interface BrandSearchResult {
  /** Cuántas marcas coinciden en total (las `hits` son las primeras). */
  total: number
  hits: BrandSearchHit[]
  /** La búsqueda corregida («farmasia» → «farmacia») cuando la escrita no coincide con NINGUNA
   * marca del catálogo, con ninguna tarjeta; ausente si no hay una corrección segura. */
  suggestion?: string
}

/** Lo que se busca: el nombre, los rubros y qué es el comercio. Los emisores no: «brou» con Itaú
 * listaría las 1.118 marcas de BROU, y eso ya lo dice el selector de tarjetas. */
const haystackMemo = new WeakMap<BrandSearchRow, SearchHaystack>()
function haystackOf(row: BrandSearchRow): SearchHaystack {
  let hay = haystackMemo.get(row)
  if (!hay) {
    hay = searchHaystack([row.name, ...row.categories, row.summary, ...(row.tags ?? [])], row.name)
    haystackMemo.set(row, hay)
  }
  return hay
}

/**
 * Las palabras del catálogo y en cuántas marcas aparece cada una, más las de los sinónimos
 * («lavarropas» no lo dice ninguna marca y sí encuentra). Sólo palabras de letras de 4 o más: los
 * números y las siglas no se corrigen.
 */
const vocabularyMemo = new WeakMap<readonly BrandSearchRow[], Map<string, number>>()
function vocabularyOf(rows: readonly BrandSearchRow[]): Map<string, number> {
  let vocabulary = vocabularyMemo.get(rows)
  if (vocabulary) return vocabulary
  vocabulary = new Map()
  for (const row of rows) {
    if (!row.offers.length) continue
    for (const word of new Set(haystackOf(row).text.split(' '))) {
      if (word.length >= 4 && /^\p{L}+$/u.test(word))
        vocabulary.set(word, (vocabulary.get(word) ?? 0) + 1)
    }
  }
  for (const word of SEARCH_SYNONYMS.keys()) if (!vocabulary.has(word)) vocabulary.set(word, 1)
  vocabularyMemo.set(rows, vocabulary)
  return vocabulary
}

/** Una palabra corta sólo admite una letra de diferencia; desde 8 letras, dos. Menos de 5 nada:
 * a 4 letras «zara» está a una de «para», «cara» y «sara», y ninguna es lo que se buscó. */
function typoLimit(word: string): number {
  return word.length >= 8 ? 2 : word.length >= 5 ? 1 : 0
}

/**
 * La búsqueda partida en lo que se busca como texto y lo que filtra el pago: «farmacia brou
 * débito» → texto [farmacia], emisor brou, débito. El texto de una marca no nombra emisores (ver
 * `haystackOf`), así que «farmacia itaú» buscado como texto no encontraba nada.
 */
function parseQuery(query: string) {
  const all = searchTokens(query)
  const issuers = searchIssuers(all, BANKOS_BANKS)
  const issuerWords = new Set(
    BANKOS_BANKS.filter(bank => issuers.includes(bank.id)).flatMap(bank => [
      bank.id,
      ...foldSearchText(bank.name).split(' '),
    ])
  )
  return {
    all,
    text: all.filter(token => !issuerWords.has(token)),
    issuerWords,
    issuers,
    kinds: searchCardKinds(all),
  }
}

/**
 * «farmasia» daba 0 en la lista, en el mapa y en el catálogo entero, y la página sólo ofrecía
 * borrar la búsqueda (21/12/2026). Cada palabra que no coincide con nada se cambia por la palabra
 * más cercana del catálogo (a igual distancia, la de más marcas) y la corrección se ofrece sólo
 * si encuentra algo. Una palabra que sí coincide sola no se toca: el error está en otra.
 */
export function searchSuggestion(rows: readonly BrandSearchRow[], query: string): string | null {
  const { all, text, issuerWords } = parseQuery(query)
  if (text.every(isNonTextToken)) return null
  const live = rows.filter(row => row.offers.length > 0)
  if (live.some(row => matchesSearch(haystackOf(row), text))) return null
  const vocabulary = vocabularyOf(rows)
  let changed = false
  const fixed = all.map(token => {
    const limit = typoLimit(token)
    if (!limit || isNonTextToken(token) || issuerWords.has(token) || !/^\p{L}+$/u.test(token))
      return token
    if (live.some(row => matchesSearch(haystackOf(row), [token]))) return token
    let best: string | null = null
    let bestDistance = limit + 1
    let bestCount = 0
    for (const [word, count] of vocabulary) {
      const distance = editDistance(token, word, limit)
      if (distance < bestDistance || (distance === bestDistance && count > bestCount)) {
        best = word
        bestDistance = distance
        bestCount = count
      }
    }
    if (best === null || bestDistance > limit) return token
    changed = true
    return best
  })
  if (!changed) return null
  const fixedText = fixed.filter(token => !issuerWords.has(token))
  return live.some(row => matchesSearch(haystackOf(row), fixedText)) ? fixed.join(' ') : null
}

/**
 * Las marcas que coinciden con `query` y en las que NO descuenta ninguna de las tarjetas de
 * `exclude` (las que la persona ya eligió, o sus emisores: si una descontara, la marca estaría en
 * su mapa y lo que la esconde es otro filtro, que la lista vacía ya ofrece sacar). Con BROU débito,
 * una farmacia que sólo descuenta con BROU crédito no está en el mapa y SÍ va acá: antes se excluía
 * por emisor y la lista vacía no la nombraba (21/12/2026). Primero las de más locales.
 */
export function searchBrandsElsewhere(
  rows: readonly BrandSearchRow[],
  query: string,
  exclude: readonly string[],
  limit = 5
): BrandSearchResult {
  const { text, issuers, kinds } = parseQuery(query)
  // Sólo relleno, días o un emisor («hoy», «sábado», «brou»): no nombra ningún comercio, y
  // traería el catálogo entero.
  if (text.every(isNonTextToken)) return { total: 0, hits: [] }
  const excluded = excluderOf(exclude)
  // «farmacia itaú»: donde Itaú descuenta. «farmacia débito»: donde algún emisor descuenta con
  // débito; «brou débito», donde BROU descuenta con débito.
  const paysWith = (row: BrandSearchRow) =>
    row.offers.some(
      offer =>
        (!issuers.length || issuers.includes(offer.bankId)) &&
        (!kinds.length || kinds.some(kind => offerHas(offer, kind)))
    )
  const matches = rows.filter(
    row =>
      row.offers.length > 0 &&
      !excluded(row) &&
      paysWith(row) &&
      matchesSearch(haystackOf(row), text)
  )
  matches.sort((a, b) => b.locations - a.locations || a.name.localeCompare(b.name, 'es'))
  const suggestion = matches.length ? null : searchSuggestion(rows, query)
  return {
    ...(suggestion ? { suggestion } : {}),
    total: matches.length,
    hits: matches.slice(0, limit).map(row => ({
      brandId: row.brandId,
      name: row.name,
      pageSlug: row.pageSlug,
      bankIds: [...new Set(row.offers.map(o => o.bankId))],
      kinds: kindsOf(row),
      locations: row.locations,
    })),
  }
}

/** Crédito/débito por emisor, uniendo las ofertas repetidas de un mismo emisor. */
function kindsOf(row: BrandSearchRow): BrandSearchHit['kinds'] {
  const byBank = new Map<string, BrandSearchHit['kinds'][number]>()
  for (const offer of row.offers) {
    const entry = byBank.get(offer.bankId) ?? { bankId: offer.bankId, credit: false, debit: false }
    entry.credit ||= offerHas(offer, 'credit')
    entry.debit ||= offerHas(offer, 'debit')
    byBank.set(offer.bankId, entry)
  }
  return [...byBank.values()]
}
