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

/** Las palabras de la búsqueda, plegadas. Vacía = no filtrar. */
export function searchTokens(query: string | null | undefined): string[] {
  return foldSearchText(query ?? '')
    .split(' ')
    .filter(Boolean)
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
    token.length <= SHORT_TOKEN
      ? hay.text.startsWith(token) || hay.text.includes(` ${token}`)
      : hay.text.includes(token) || hay.compact.includes(token)
  )
}
