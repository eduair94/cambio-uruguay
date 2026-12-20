// La caja «Buscar comercio, rubro o producto» de /descuentos-con-tarjeta-uruguay.
//
// Pura y sin Vue: la página arma una vez el texto de cada local (`searchHaystack`) y filtra con
// `matchesSearch` en cada tecla.
//
// Lo que arregla (pasada de rotura del 20/12/2026, con el catálogo de ese día):
// - «mcdonalds» y «mc donalds» daban 0 y sólo «McDonald's» encontraba: el apóstrofo se borra y
//   cada palabra se compara también contra el texto sin espacios.
// - «tiendainglesa» daba 0: lo mismo, el texto sin espacios.
// - «farmacia pocitos» daba 0 porque se buscaba la frase entera: ahora cada palabra tiene que
//   aparecer en algún campo, no todas juntas en el mismo.
// - «brou» daba 0 con todas las tarjetas marcadas: el emisor no estaba entre los campos.
// - «oca» traía 397 locales porque coincidía DENTRO de «local», «boca», «tapioca»: una palabra
//   de tres letras o menos tiene que ser el comienzo de una palabra.
// - «2x1» daba 0 con 180 beneficios que lo prometen, y «20%» traía una carnicería por el «20»
//   suelto de su nombre: lo que el beneficio PROMETE no estaba entre los campos. Ahora cada local
//   suma `offerSearchTerms` (el porcentaje como «20pct», la promo como «2x1») y la búsqueda
//   escribe «20%» igual, así que «20%» encuentra el descuento y no el número.

/** Minúscula, sin tildes, sin apóstrofos y con cualquier otro signo como espacio. */
export function foldSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/['’‘`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export interface SearchHaystack {
  /** Todo el texto del local, plegado y separado por un espacio. */
  text: string
  /** El mismo texto sin espacios: «tienda inglesa» → «tiendainglesa». */
  compact: string
}

/** El texto buscable de un local a partir de sus campos (vacíos y repetidos no molestan). */
export function searchHaystack(fields: ReadonlyArray<string | null | undefined>): SearchHaystack {
  const text = fields
    .filter((f): f is string => typeof f === 'string' && f.length > 0)
    .map(foldSearchText)
    .filter(Boolean)
    .join(' ')
  return { text, compact: text.replace(/ /g, '') }
}

/** «20 %», «20%» y «20 por ciento» → «20pct»; «2 x 1» → «2x1». Antes de plegar: el signo se pierde. */
function markOfferWords(text: string): string {
  return text
    .replace(/(\d{1,3})\s*(?:%|por\s*ciento\b)/giu, ' $1pct ')
    .replace(/\b(\d)\s*x\s*(\d)\b/giu, ' $1x$2 ')
}

/** Las palabras de la búsqueda, plegadas. Vacía = no filtrar. */
export function searchTokens(query: string | null | undefined): string[] {
  return foldSearchText(markOfferWords(query ?? ''))
    .split(' ')
    .filter(Boolean)
}

/**
 * Lo que un beneficio promete, en las mismas palabras que `searchTokens` hace de «20%» o «2x1».
 * Sólo eso del texto del beneficio: el texto entero trae exclusiones («no válido en bebidas
 * alcohólicas») y buscar «bebidas» traería a cada local de la campaña.
 */
export function offerSearchTerms(
  texts: ReadonlyArray<string | null | undefined>,
  percentages: ReadonlyArray<number | null | undefined> = []
): string[] {
  const out = new Set<string>()
  for (const pct of percentages)
    if (typeof pct === 'number' && pct > 0 && pct <= 100) out.add(`${Math.round(pct)}pct`)
  for (const text of texts) {
    if (!text) continue
    for (const word of foldSearchText(markOfferWords(text)).split(' '))
      if (/^\d{1,3}pct$|^\dx\d$/.test(word)) out.add(word)
  }
  return [...out]
}

/** Una palabra corta sólo vale al comienzo de una palabra del texto. */
const SHORT_TOKEN = 3

/**
 * ¿El local tiene TODAS las palabras buscadas? La búsqueda entera sin espacios también vale
 * («tienda inglesa» encuentra un texto que dice «tiendainglesa»).
 */
export function matchesSearch(hay: SearchHaystack, tokens: readonly string[]): boolean {
  if (!tokens.length) return true
  if (tokens.length > 1 && hay.compact.includes(tokens.join(''))) return true
  return tokens.every(token =>
    // «20pct» es una palabra entera: si no, «20%» encontraría también los «120 %».
    /^\d+pct$/.test(token)
      ? ` ${hay.text} `.includes(` ${token} `)
      : token.length <= SHORT_TOKEN
        ? hay.text.startsWith(token) || hay.text.includes(` ${token}`)
        : hay.text.includes(token) || hay.compact.includes(token)
  )
}
