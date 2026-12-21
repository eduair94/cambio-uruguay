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
//
// Y la segunda pasada (21/12/2026): la caja dice «o producto», pero lo que se compra casi nunca
// está escrito en el comercio. «juguetes», «remedios», «zapatos», «celular», «perro», «taller» y
// «gimnasio» daban 0 con todas las tarjetas, con rubros Jugueterías, Farmacias, Moda, Tecnología,
// Mascotas, Vehículos y Deporte en el mapa; «helado» traía 25 locales de 240 heladerías y «café»
// 32 de 218 cafeterías. `SEARCH_SYNONYMS` le suma a esas palabras el rubro que las vende.
//
// Tercera pasada (21/12/2026, 7.270 locales con todas las tarjetas): «super», como se dice el
// supermercado en Uruguay, traía 227 donde «supermercado» trae los ~980 de Mercados; «heladera»,
// «tv» y «lavarropas» daban 0 con 11 marcas que dicen «electrodomésticos»; «iphone» y
// «playstation» daban 0 con iPlace, Mundo Mac y On Gamer en Tecnología.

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
  /** El nombre de la marca sin espacios, donde una palabra corta vale también por dentro. */
  name?: string
  /** Las palabras del nombre de la marca, plegadas: «Chivipizza Centro» → «chivipizza», «centro». */
  nameWords?: string[]
}

/**
 * El texto buscable de un local a partir de sus campos (vacíos y repetidos no molestan). `name` es
 * el nombre de la marca: los nombres pegan palabras («Chivipizza», «Farmashop», «DelCampo») y ahí
 * una palabra corta se busca también por dentro (ver `matchesToken`).
 */
export function searchHaystack(
  fields: ReadonlyArray<string | null | undefined>,
  name?: string | null
): SearchHaystack {
  const text = fields
    .filter((f): f is string => typeof f === 'string' && f.length > 0)
    .map(foldSearchText)
    .filter(Boolean)
    .join(' ')
  const hay: SearchHaystack = { text, compact: text.replace(/ /g, '') }
  if (name != null) {
    const folded = foldSearchText(name)
    hay.name = folded.replace(/ /g, '')
    hay.nameWords = folded.split(' ').filter(Boolean)
  }
  return hay
}

/** «20 %», «20%» y «20 por ciento» → «20pct»; «2 x 1» → «2x1». Antes de plegar: el signo se pierde. */
function markOfferWords(text: string): string {
  return text
    .replace(/(\d{1,3})\s*(?:%|por\s*ciento\b)/giu, ' $1pct ')
    .replace(/\b(\d)\s*x\s*(\d)\b/giu, ' $1x$2 ')
}

/**
 * Un emoji en la caja (el teclado del teléfono los ofrece junto a la palabra) se plegaba a nada:
 * «🍕» no filtraba y la lista mostraba los 1.216 comercios con «🍕» escrito arriba (21/12/2026).
 * Los de rubros que el mapa tiene se leen como la palabra; los demás siguen sin filtrar.
 */
const EMOJI_WORDS: ReadonlyMap<string, string> = new Map([
  ['🍕', 'pizza'],
  ['🍔', 'hamburguesa'],
  ['🍣', 'sushi'],
  ['🍺', 'cerveza'],
  ['🍷', 'vino'],
  ['☕', 'cafe'],
  ['🍦', 'helado'],
  ['🍨', 'helado'],
  ['💊', 'farmacia'],
  ['⛽', 'nafta'],
  ['🛒', 'supermercado'],
  ['👕', 'ropa'],
  ['👗', 'ropa'],
  ['👟', 'zapatillas'],
  ['📚', 'libros'],
  ['🐶', 'mascota'],
  ['🐱', 'mascota'],
  ['📱', 'celular'],
  ['💻', 'computadora'],
  ['🏨', 'hotel'],
  ['✈', 'pasaje'],
])
function emojiToWords(text: string): string {
  // U+FE0F (presentación de emoji) acompaña a «☕️» o «✈️» según el teclado: no cambia el símbolo.
  let out = text.replace(/\uFE0F/g, '')
  for (const [emoji, word] of EMOJI_WORDS) out = out.replaceAll(emoji, ` ${word} `)
  return out
}

/** Las palabras de la búsqueda, plegadas. Vacía = no filtrar. «fin de semana» es una: «finde». */
export function searchTokens(query: string | null | undefined): string[] {
  return foldSearchText(markOfferWords(emojiToWords(query ?? '')))
    .replace(/\bfin de semana\b/g, 'finde')
    .split(' ')
    .filter(Boolean)
}

/**
 * Lo que se escribe en una página de descuentos sin nombrar un comercio: «farmacias con
 * descuento», «descuentos en heladerías». Ningún local dice «descuento» ni «con», así que cada una
 * de esas búsquedas daba 0 (medido el 21/12/2026 sobre 7.270 locales). No filtran: se dan por
 * cumplidas, y la búsqueda decide con las demás palabras.
 */
const FILLER_WORDS: ReadonlySet<string> = new Set([
  'descuento',
  'descuentos',
  'beneficio',
  'beneficios',
  'promo',
  'promos',
  'promocion',
  'promociones',
  'oferta',
  'ofertas',
  'tarjeta',
  'tarjetas',
  'con',
  'en',
  'de',
  'del',
  'el',
  'la',
  'los',
  'las',
  'para',
  'por',
  'y',
  'o',
  'al',
  // Cómo se pregunta: «¿qué farmacia tiene descuento?», «dónde hay descuento en farmacias»,
  // «farmacia cerca», «farmacias abiertas» daban 0 (21/12/2026). La cercanía la resuelve «Cerca
  // mío» y el horario el local: la palabra sola no filtra nada que el catálogo sepa.
  'que',
  'donde',
  'hay',
  'tiene',
  'tienen',
  'cerca',
  'cercano',
  'cercanos',
  'cercana',
  'cercanas',
  'abierto',
  'abiertos',
  'abierta',
  'abiertas',
])

/**
 * Los días que se escriben en la búsqueda (1 = lunes … 7 = domingo, como `appliesOnDay`). Ningún
 * texto de local dice «sábado»: la página filtra por los días del beneficio (`searchDays`).
 */
const DAY_WORDS: ReadonlyMap<string, readonly number[]> = new Map([
  ['lunes', [1]],
  ['martes', [2]],
  ['miercoles', [3]],
  ['jueves', [4]],
  ['viernes', [5]],
  ['sabado', [6]],
  ['sabados', [6]],
  ['domingo', [7]],
  ['domingos', [7]],
  ['finde', [6, 7]],
])

/** «hoy farmacia» daba 0 al lado de los 70 de «farmacia»: «hoy» se buscaba como texto. Es el día
 * de hoy, el mismo que el filtro «Hoy» (21/12/2026). */
const TODAY_WORD = 'hoy'

/** Los días que nombra la búsqueda, sin repetir y en orden; `today` (1–7) es el de «hoy». Vacío =
 * ningún día. */
export function searchDays(tokens: readonly string[], today?: number): number[] {
  const days = new Set(
    tokens.flatMap(token =>
      token === TODAY_WORD ? (today ? [today] : []) : (DAY_WORDS.get(token) ?? [])
    )
  )
  return [...days].sort((a, b) => a - b)
}

/**
 * «débito», «crédito»: con qué se paga. Ningún texto de local lo dice, así que «farmacia débito»,
 * «brou débito» y «oca crédito» daban 0 (21/12/2026). La página filtra por el medio de pago del
 * beneficio (`searchCardKinds`), como hace con los días.
 */
const KIND_WORDS: ReadonlyMap<string, CardKind> = new Map([
  ['debito', 'debit'],
  ['debitos', 'debit'],
  ['credito', 'credit'],
  ['creditos', 'credit'],
])

export type CardKind = 'credit' | 'debit'

/** Los medios de pago que nombra la búsqueda, en orden fijo. Vacío = cualquiera. */
export function searchCardKinds(tokens: readonly string[]): CardKind[] {
  const kinds = new Set(tokens.map(token => KIND_WORDS.get(token)).filter(Boolean))
  return (['credit', 'debit'] as const).filter(kind => kinds.has(kind))
}

/**
 * Los emisores que nombra la búsqueda («brou», «itau», «mercado pago»), para que el medio de pago
 * sea el de ESE emisor: con «brou débito», un local donde Itaú descuenta con débito y BROU sólo con
 * crédito no es lo que se pidió. `banks` es `BANKOS_BANKS` (pasado: este archivo no importa nada).
 */
export function searchIssuers(
  tokens: readonly string[],
  banks: ReadonlyArray<{ id: string; name: string }>
): string[] {
  const words = new Set(tokens)
  return banks
    .filter(
      bank =>
        words.has(bank.id) ||
        foldSearchText(bank.name)
          .split(' ')
          .every(word => words.has(word))
    )
    .map(bank => bank.id)
}

/** Una palabra que no filtra por texto: relleno, un día o un medio de pago (los filtra la página). */
export function isNonTextToken(token: string): boolean {
  return (
    FILLER_WORDS.has(token) || DAY_WORDS.has(token) || KIND_WORDS.has(token) || token === TODAY_WORD
  )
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
 * Lo que la gente busca → cómo lo escribe el catálogo (los rubros de Bankos, plegados). Una
 * palabra encuentra lo suyo O lo de su rubro. Sólo palabras que daban 0 o casi nada medido con
 * todas las tarjetas; cada valor tiene que aparecer en el texto de algún local, lo vigila el test.
 */
const SYNONYM_GROUPS: ReadonlyArray<readonly [readonly string[], readonly string[]]> = [
  [['juguete', 'juguetes', 'juego', 'juegos'], ['jugueteria']],
  [['remedio', 'remedios', 'medicamento', 'medicamentos', 'medicina'], ['farmacia']],
  [
    ['zapato', 'zapatos', 'zapatilla', 'zapatillas', 'championes'],
    ['calzado', 'zapateria'],
  ],
  [['ropa'], ['moda']],
  [
    [
      'celular',
      'celulares',
      'telefono',
      'computadora',
      'computadoras',
      'notebook',
      'electronica',
      'iphone',
      'playstation',
      'consola',
      'videojuegos',
    ],
    ['tecnologia'],
  ],
  [
    [
      'heladera',
      'heladeras',
      'lavarropas',
      'televisor',
      'televisores',
      'tv',
      'microondas',
      'electrodomestico',
    ],
    ['electrodomesticos'],
  ],
  [['perro', 'perros', 'gato', 'gatos', 'mascota', 'veterinaria', 'veterinarias'], ['mascota']],
  [['taller', 'mecanico', 'neumatico', 'neumaticos', 'gomeria', 'repuestos'], ['vehiculo']],
  [['gimnasio', 'gimnasios', 'gym'], ['deporte']],
  [
    ['nafta', 'combustible', 'gasolina', 'gasoil'],
    ['nafta', 'combustible'],
  ],
  [['lentes', 'anteojos', 'gafas'], ['optica']],
  [['helado', 'helados'], ['heladeria']],
  [['cafe'], ['cafeteria']],
  [['libro', 'libros'], ['libreria']],
  [['supermercado', 'supermercados', 'super', 'supers', 'almacen'], ['mercado']],
  [['hotel', 'hoteles', 'pasaje', 'pasajes', 'turismo'], ['viaje']],
  // Medido el 21/12/2026: «dentista» y «odontologo» daban 0 con cuatro consultorios en el mapa
  // («Odontología Central», «Consultorio dental»), «barberia» 1 de 3 («Gold Barber», «NF
  // BarberStudio») y «restoran» 0. Son nombres de locales, no rubros.
  [
    ['dentista', 'dentistas', 'odontologo', 'odontologos', 'odontologa'],
    ['odontolog', 'dental'],
  ],
  [['barberia', 'barberias', 'barbero', 'barbershop'], ['barber']],
  [['restoran', 'restoranes', 'restorant'], ['restaurant']],
]

export const SEARCH_SYNONYMS: ReadonlyMap<string, readonly string[]> = new Map(
  SYNONYM_GROUPS.flatMap(([words, also]) => words.map(word => [word, also] as const))
)

const SYNONYM_TARGETS: ReadonlySet<string> = new Set(SYNONYM_GROUPS.flatMap(([, also]) => also))

/**
 * El nombre de un lugar (un barrio) para el texto buscable, sin las palabras a las que lleva un
 * sinónimo: el barrio «Mercado Modelo, Bolívar» respondía a «super» (→ «mercado») con sus 90
 * locales, que no son supermercados (21/12/2026).
 */
export function placeSearchText(name: string | null | undefined): string | null {
  if (!name) return null
  const words = foldSearchText(name)
    .split(' ')
    .filter(word => word && !SYNONYM_TARGETS.has(word))
  return words.length ? words.join(' ') : null
}

/**
 * El singular de una palabra en plural, o null. «pizzerias» daba 2 donde «pizzeria» da 20 y «bares»
 * 2 donde «bar» da 99: los rubros y los nombres van casi siempre en singular. Sólo suma resultados:
 * se prueba después de la palabra tal cual.
 */
function singularOf(token: string): string | null {
  if (token.length <= 4 || !token.endsWith('s')) return null
  return /[^aeiou]es$/.test(token) ? token.slice(0, -2) : token.slice(0, -1)
}

/**
 * Una palabra de hasta 5 letras vale al comienzo de una palabra del texto o dentro del nombre de la
 * marca, no dentro de cualquier palabra: «dona» encontraba 96 marcas por «Maldonado», «ramen» 7
 * por «Colonia del Sacramento», «tres» las que venden «postres» (21/12/2026). Dentro del nombre
 * vale como comienzo o final de una de sus palabras, porque los nombres pegan palabras: «pizza»
 * encuentra «Chivipizza» y «shop» a «Farmashop». En el MEDIO de una palabra del nombre no: «uber»
 * encontraba a «L'Auberge» y «mate» a «Cinemateca» (segunda vuelta, 21/12/2026). Desde 6 letras
 * una coincidencia por dentro ya casi nunca es casual.
 */
const MID_WORD_MIN = 6

function matchesToken(hay: SearchHaystack, token: string): boolean {
  // «20pct» es una palabra entera: si no, «20%» encontraría también los «120 %».
  if (/^\d+pct$/.test(token)) return ` ${hay.text} `.includes(` ${token} `)
  const atWordStart = hay.text.startsWith(token) || hay.text.includes(` ${token}`)
  if (token.length <= SHORT_TOKEN) return atWordStart
  if (token.length < MID_WORD_MIN) {
    if (atWordStart) return true
    // Sin nombre aparte (un llamador viejo), el texto entero pegado como antes.
    if (hay.name == null) return hay.compact.includes(token)
    return [hay.name, ...(hay.nameWords ?? [])].some(w => w.startsWith(token) || w.endsWith(token))
  }
  return hay.text.includes(token) || hay.compact.includes(token)
}

/**
 * Una letra sola es una palabra entera, no el comienzo de cualquiera: «h&m» se pliega a «h m» y
 * cada letra encontraba toda palabra que empezara con ella (88 marcas para «h&m», 1.938 para
 * «c&a», 21/12/2026). Sólo la última letra de una búsqueda con otras palabras sigue siendo un
 * comienzo, porque es la que se está escribiendo («farmacia s» camino a «farmacia san»), y una
 * búsqueda hecha sólo de letras sueltas («h m», «c&a») no tiene ninguna a medio escribir. Una letra
 * sola, la primera tecla, sigue siendo un comienzo.
 * Lo mismo con dos letras antes de otra palabra: «ta-ta» (Ta-Ta) se pliega a «ta ta» y cada «ta»
 * encontraba «tarjeta» y «Tacuarembó» (143 locales contra los 84 de «tata»). «mc donalds» y «di
 * pasta» siguen andando: «mc» y «di» son palabras enteras de esos nombres.
 * La búsqueda pegada sin espacios necesita `MIN_JOINED` letras: «hm» aparece dentro de cualquier
 * texto que diga «...h m...» entre dos palabras.
 */
const MIN_JOINED = 4

/**
 * ¿El local tiene TODAS las palabras buscadas? La búsqueda entera sin espacios también vale
 * («tienda inglesa» encuentra un texto que dice «tiendainglesa»). Las palabras de relleno y los
 * días no cuentan (ver `FILLER_WORDS` y `DAY_WORDS`), y un plural vale también en singular.
 */
export function matchesSearch(hay: SearchHaystack, tokens: readonly string[]): boolean {
  if (!tokens.length) return true
  const joined = tokens.join('')
  if (tokens.length > 1 && joined.length >= MIN_JOINED && hay.compact.includes(joined)) return true
  const allLetters = tokens.length > 1 && tokens.every(token => token.length === 1)
  return tokens.every((token, i) => {
    if (isNonTextToken(token)) return true
    if ((token.length === 1 && allLetters) || (token.length <= 2 && i < tokens.length - 1))
      return ` ${hay.text} `.includes(` ${token} `)
    if (matchesToken(hay, token)) return true
    if ((SEARCH_SYNONYMS.get(token) ?? []).some(also => matchesToken(hay, also))) return true
    // El singular, como palabra entera: «flores» no puede volverse el «flor» de «Florida».
    const singular = singularOf(token)
    if (singular === null) return false
    return (
      ` ${hay.text} `.includes(` ${singular} `) ||
      (SEARCH_SYNONYMS.get(singular) ?? []).some(also => matchesToken(hay, also))
    )
  })
}
