// What to read next, computed from the navigation model.
//
// WHY THIS EXISTS: the analytics say the site is a collection of dead ends. A
// tweet put 471 sessions on `/tarjetas-de-credito-uruguay` in one morning and
// the whole site served 1,21 pages per session — people read the page they were
// sent to, found no visible way deeper, and left. Meanwhile the long tail that
// organic search actually feeds on (guides, tools, the programmatic families)
// gets almost no internal links pointing at it.
//
// So this module answers one question per route: given where the reader is,
// which five other pages are worth a click? It is deliberately computed rather
// than hand-curated — a hand-written adjacency map for ~100 hubs plus 1.255
// programmatic URLs would rot the day somebody adds a page, and `siteNav.ts`
// already carries the signal (per-entry Spanish keywords, section membership,
// sitemap priority) that a good answer needs.
//
// The block renders server-side on purpose: these are crawlable <a> links, so
// they spread internal PageRank into the long tail as well as giving the reader
// somewhere to go.
//
// PURE module (no Vue/Nuxt imports, relative imports only) so vitest can
// exercise the ranking directly — same contract as `siteNav.ts` and `ads.ts`.

import { isBareRoute } from './bareRoutes'
import { PREFIXED_LOCALE_CODES } from './locales'
import { NAV_SECTIONS, tokenize } from './siteNav'

/** Locale prefixes the router can put in front of a path, the machine-translated ones included. */
const LOCALE_PREFIXES = PREFIXED_LOCALE_CODES.map(code => `/${code}`)

/**
 * Routes that show no "what to read next" block.
 *
 * Three reasons, none of them about the page being unimportant:
 *   - it IS the navigation (`/`, `/buscar`, `/mapa-del-sitio`) and a second,
 *     worse list of links below it only competes with the good one;
 *   - it is a conversion or an account flow (`/conectar`, `/contacto`,
 *     `/cuenta`) where the job is to finish a form, not to leave;
 *   - it is plumbing (`/offline`, `/estado`) or legal boilerplate nobody browses.
 *
 * The chrome-free routes (`/widget`, `/pizarra`) drop out separately through
 * `isBareRoute`: they render without site chrome by design.
 */
const NO_RELATED = [
  '/cuenta',
  '/conectar',
  '/contacto',
  '/boton-de-arrepentimiento',
  '/novedades',
  '/proyectos',
  '/offline',
  '/estado',
  '/buscar',
  '/mapa-del-sitio',
  '/privacidad',
  '/terminos',
  '/acerca',
] as const

/**
 * Routes with no block of their own, whose children keep theirs.
 *
 * Both are indexes: `/herramientas` is already a wall of links to the tools and
 * `/newsletter` is the signup form. What sits below them is the opposite kind of
 * page — a calculator someone reached from Google, an archived issue someone is
 * reading — and those are among the best recirculation opportunities on the
 * site. Prefix-matching them into {@link NO_RELATED} silently took the block off
 * every tool page, which is the mistake this list exists to prevent.
 */
const NO_RELATED_EXACT = ['/herramientas', '/newsletter'] as const

/** Shown as a destination nowhere: same reasoning as {@link NO_RELATED}, plus the home page. */
const NEVER_SUGGEST = new Set<string>([
  '/',
  '/pizarra',
  '/estado',
  '/conectar',
  '/contacto',
  '/boton-de-arrepentimiento',
  '/novedades',
  '/proyectos',
  '/mapa-del-sitio',
  '/privacidad',
  '/terminos',
  '/acerca',
  '/estadisticas-del-sitio',
  '/paginas-mas-visitadas',
  '/origen-del-trafico',
  '/analiticas',
])

/**
 * Tokens with no discriminating power in this corpus.
 *
 * Two families, both load-bearing. `uruguay` appears in roughly half the slugs
 * on the site, so leaving it in would make every page "related" to every other
 * page. The second family is the *intent* vocabulary — `mejor`, `ranking`,
 * `comparativa`, `conviene` — which the keyword lists use to catch search
 * phrasing. Those words say how a reader is asking, never what about: without
 * this list the credit-card ranking's nearest neighbour is the casa-de-cambio
 * ranking, on the strength of sharing the words "mejor" and "ranking".
 */
const STOPWORDS = new Set([
  'uruguay',
  'uruguayo',
  'uruguaya',
  'mejor',
  'peor',
  'ranking',
  'tier',
  'list',
  'comparativa',
  'comparar',
  'compara',
  'comparacion',
  'conviene',
  'convenient',
  'cual',
  'top',
  'guia',
  'tip',
  'info',
  'informacion',
  'todo',
  'toda',
  'ahora',
  'necesito',
  'quiero',
  'puedo',
  'saber',
  'hacer',
  'tener',
  'sirve',
  'paso',
  'del',
  'la',
  'el',
  'lo',
  'los',
  'las',
  'un',
  'una',
  'con',
  'sin',
  'por',
  'para',
  'que',
  'como',
  'mas',
  'muy',
  'hoy',
  'ser',
  'son',
  'esta',
  'este',
  'mi',
  'tu',
  'su',
  'me',
  'te',
  'le',
  'se',
  'no',
  'si',
  'donde',
  'cuando',
  'quien',
  'cual',
  'online',
  'web',
])

/** Below this the block would read as broken, so it gets padded. Above it, short is fine. */
const MIN_RELATED = 3

/** One suggestion, resolved to what the component needs to render a card. */
export interface RelatedPage {
  /** App-relative route, pre-`localePath()`. */
  to: string
  /** i18n key for the label — never a raw literal, so the block is trilingual for free. */
  labelKey: string
  /** MDI icon name. */
  icon: string
  /** i18n key of the owning section, rendered as the card's chip. */
  sectionKey: string
  /** Only an explicit housing destination can carry these search modes. */
  query?: { operation: 'rent' | 'sale'; mode?: 'budget' }
}

export interface RelatedContext {
  operation?: unknown
  mode?: unknown
  /**
   * Routes another block on the same page already links (the directory/analysis block right above
   * this one, `utils/directorioAnalisis.ts`). They are dropped before picking, so the block fills
   * with other pages instead of repeating a card the reader just walked past.
   */
  exclude?: readonly string[]
}

interface Candidate extends RelatedPage {
  section: string
  tokens: Set<string>
  priority: number
}

/** Crude Spanish singulariser: `tarjetas` → `tarjeta`, so plural and singular slugs meet. */
function singular(token: string): string {
  if (token.length > 4 && token.endsWith('es')) return token.slice(0, -2)
  if (token.length > 3 && token.endsWith('s')) return token.slice(0, -1)
  return token
}

/** Folded, de-pluralised, stopword-free content words. */
function contentTokens(phrases: readonly string[]): Set<string> {
  const out = new Set<string>()
  for (const phrase of phrases) {
    for (const raw of tokenize(phrase.replace(/[/-]/g, ' '))) {
      if (STOPWORDS.has(raw)) continue
      const token = singular(raw)
      if (token.length < 3 || STOPWORDS.has(token)) continue
      out.add(token)
    }
  }
  return out
}

/** Every internal nav route, flattened once and reused for every lookup. */
const CANDIDATES: readonly Candidate[] = Object.freeze(
  NAV_SECTIONS.flatMap(section =>
    section.entries
      .filter(entry => !!entry.to && !NEVER_SUGGEST.has(entry.to))
      .map(entry => ({
        to: entry.to as string,
        labelKey: entry.labelKey,
        icon: entry.icon,
        sectionKey: section.titleKey,
        section: section.id,
        tokens: contentTokens([entry.to as string, ...(entry.keywords ?? [])]),
        priority: entry.priority ?? 0.6,
      }))
  )
)

/**
 * Inverse document frequency per token, over the nav corpus.
 *
 * Counting shared words flat gets this wrong in a specific, predictable way:
 * `dolar` occurs in a third of the pages on a currency-exchange site, so two
 * pages sharing it have told you almost nothing, while two pages sharing
 * `clearing` or `aduana` are about the same thing. Weighting each shared token
 * by `log(N / df)` prices that in, and it needs no maintenance — the weights
 * follow the corpus as pages are added.
 */
const IDF: ReadonlyMap<string, number> = (() => {
  const df = new Map<string, number>()
  for (const candidate of CANDIDATES) {
    for (const token of candidate.tokens) df.set(token, (df.get(token) ?? 0) + 1)
  }
  const total = CANDIDATES.length
  return new Map([...df].map(([token, count]) => [token, Math.log(total / count)]))
})()

/** A shared token this weak is corpus noise, not a topic. */
const MIN_SIGNAL = 1

/** Suggestions must score at least this fraction of the best hit to be shown at all. */
const RELEVANCE_FLOOR = 0.4

/** Overlap this strong is topical on its own, however good the page's best neighbour is. */
const STRONG_SIGNAL = 3.5

/** Strips the query, a trailing slash and the locale prefix. `/en/mapa` → `/mapa`. */
export function normalizeRelatedPath(path: string): string {
  const clean = (path.split('?')[0] ?? '').split('#')[0]?.replace(/\/+$/, '') || '/'
  for (const prefix of LOCALE_PREFIXES) {
    if (clean === prefix) return '/'
    if (clean.startsWith(`${prefix}/`)) return clean.slice(prefix.length)
  }
  return clean
}

/** Exact match or a real path segment below it — `/casa` must not match `/casas-de-cambio`. */
function matches(path: string, list: readonly string[]): boolean {
  return list.some(entry => path === entry || path.startsWith(`${entry}/`))
}

/** True when `path` should render the "what to read next" block. */
export function relatedEnabledForPath(path: string): boolean {
  if (isBareRoute(path)) return false
  const clean = normalizeRelatedPath(path)
  if (clean === '/') return false
  if (NO_RELATED_EXACT.includes(clean as (typeof NO_RELATED_EXACT)[number])) return false
  return !matches(clean, NO_RELATED)
}

const OPPORTUNITIES_PATH = '/oportunidades-inmobiliarias-uruguay'
const RENT_DEALS = '/oportunidades-compra-para-alquilar-uruguay'
const PRESALE = '/apartamentos-en-pozo-uruguay'

const SALE_SEARCH_RELATED = [
  '/venta-viviendas-uruguay',
  RENT_DEALS,
  PRESALE,
  OPPORTUNITIES_PATH,
  '/evolucion-precio-viviendas-uruguay',
  '/comprar-o-alquilar-uruguay',
  '/impuesto-a-las-trasmisiones-patrimoniales-uruguay',
  '/deuda-de-gastos-comunes-uruguay',
]

const LAND_SEARCH_RELATED = [
  '/terrenos-en-venta-uruguay',
  '/oportunidades-terrenos-uruguay',
  '/impuesto-a-las-trasmisiones-patrimoniales-uruguay',
  '/valor-catastral-uruguay',
  '/venta-viviendas-uruguay',
  '/inmobiliarias-uruguay',
]

/** These are editorial choices, not a ranking of investment or rental quality. */
export const OPPORTUNITY_RELATED = {
  rent: [
    '/alquileres-uruguay',
    '/primer-alquiler-uruguay',
    '/alquilar-en-uruguay',
    '/alquilar-sin-recibo-de-sueldo',
    '/alquilar-estando-en-clearing',
    '/comprar-o-alquilar-uruguay',
  ],
  sale: [
    '/venta-viviendas-uruguay',
    '/comprar-o-alquilar-uruguay',
    '/deuda-de-gastos-comunes-uruguay',
    '/por-que-no-baja-el-alquiler-uruguay',
    '/limite-de-efectivo-uruguay',
    '/alquileres-uruguay',
  ],
  budget: [
    '/alquileres-uruguay',
    '/vivir-con-25000-pesos-uruguay',
    '/primer-alquiler-uruguay',
    '/alquilar-sin-recibo-de-sueldo',
    '/alquilar-estando-en-clearing',
    '/pensiones-estudiantiles-uruguay',
  ],
} as const

/**
 * Hand-picked neighbours for the routes that carry the traffic.
 *
 * The computed ranking is good enough for the long tail and needs no upkeep,
 * but on the handful of pages GA4 shows people actually landing on, "good
 * enough" is the difference between a click and a bounce — so those get an
 * editor's answer and the engine fills whatever is left. Keys resolve like nav
 * hubs do (longest path prefix), which is what lets one `/historico` entry
 * cover every casa-and-currency page under it.
 *
 * `tests/unit/relatedPages.test.ts` fails if any target here stops existing.
 */
export const CURATED: Readonly<Record<string, readonly string[]>> = Object.freeze({
  // Las tres páginas sueltas con más entradas (GA4, 28/11/2026) llevan el bloque de arriba
  // (`RelatedInline`) desde ese día: su siguiente pregunta es la que la propia página nombra al final,
  // a 12–27 pantallas en el celular. El motor elegía vecinas por palabras («deuda» → gastos comunes,
  // auto con deuda); acá van las que la página misma recomienda.
  '/que-pasa-si-no-pago-antel': [
    '/factura-de-ute-uruguay',
    '/factura-de-ose-uruguay',
    '/salir-del-clearing',
    '/saldar-deudas-uruguay',
    '/defensa-al-consumidor-uruguay',
  ],
  '/denunciar-ruidos-molestos-uruguay': [
    '/a-quien-le-reclamo-uruguay',
    '/defensa-al-consumidor-uruguay',
    '/alquilar-en-uruguay',
  ],
  '/trabajo-para-menores-de-edad-uruguay': [
    '/cuanto-me-tienen-que-pagar-uruguay',
    '/denunciar-trabajo-en-negro-uruguay',
    '/salud-financiera',
  ],
  // Used cars: the buyer's next questions are debts, fines, running costs and the licence.
  '/autos-usados-uruguay/precios': [
    '/autos-usados-uruguay/preguntas',
    '/cuanto-vale-mi-auto-uruguay',
    '/calculadora-de-patente-uruguay',
    '/mercado-de-autos-usados-uruguay',
  ],
  '/autos-usados-uruguay/preguntas': [
    '/que-auto-comprar-uruguay',
    '/comparar-autos-usados-uruguay',
    '/comprar-auto-con-deuda-uruguay',
    '/mercado-de-autos-usados-uruguay',
  ],
  // Quien compra para revender mira después cuánto pide, cuánto cuesta tenerlo y si hay repuestos.
  '/mejores-autos-para-revender-uruguay': [
    '/cuanto-vale-mi-auto-uruguay',
    '/que-auto-comprar-uruguay',
    '/repuestos-de-autos-uruguay',
    '/autos-chocados-y-con-deuda-uruguay',
  ],
  // Quien busca una pieza ya tiene el auto, o está por comprar uno roto.
  '/repuestos-de-autos-uruguay': [
    '/autos-chocados-y-con-deuda-uruguay',
    '/que-auto-comprar-uruguay',
    '/estafas-uruguay',
    '/comprar-auto-con-deuda-uruguay',
  ],
  // Quien busca un residencial está resolviendo también con qué pagarlo.
  '/residenciales-para-adultos-mayores-uruguay': [
    '/pension-a-la-vejez-uruguay',
    '/jubilacion-por-incapacidad-uruguay',
    '/pension-por-sobrevivencia-uruguay',
  ],
  // Quien espera una consulta quiere saber cómo reclamar y si puede irse a otra mutualista.
  '/tiempos-de-espera-mutualista-uruguay': [
    '/cambiar-de-mutualista-uruguay',
    '/tickets-mutualistas-uruguay',
    '/a-quien-le-reclamo-uruguay',
  ],
  // Quien mira lo que sale el dentista mira también qué le cubre la mutualista.
  '/precios-dentista-uruguay': [
    '/negocios-uruguay',
    '/tickets-mutualistas-uruguay',
    '/cambiar-de-mutualista-uruguay',
    '/carne-de-salud-uruguay',
  ],
  '/negocios-uruguay': [
    '/donde-abrir-un-negocio-uruguay',
    '/precios-dentista-uruguay',
    '/armadores-de-muebles-montevideo',
    '/services-oficiales-de-autos-uruguay',
    '/desarmaderos-de-autos-uruguay',
    '/a-quien-le-reclamo-uruguay',
  ],
  // Quien ya sabe qué falta y dónde necesita la forma legal, el local y la plata.
  '/donde-abrir-un-negocio-uruguay': [
    '/donde-abrir-un-restaurante-uruguay',
    '/que-empresa-abrir-uruguay',
    '/negocios-uruguay',
    '/cuanto-cuesta-un-empleado-uruguay',
    '/ideas-de-negocio-para-retomar-uruguay',
  ],
  // Quien encontró el local necesita la empresa, los empleados y cómo pagarlo.
  '/donde-abrir-un-restaurante-uruguay': [
    '/donde-abrir-un-negocio-uruguay',
    '/que-empresa-abrir-uruguay',
    '/cuanto-cuesta-un-empleado-uruguay',
    '/negocios-uruguay',
  ],
  // Quien llega a un desarmadero trae una pieza que no consigue o un auto que quiere entregar.
  '/desarmaderos-de-autos-uruguay': [
    '/repuestos-de-autos-uruguay',
    '/autos-chocados-y-con-deuda-uruguay',
    '/vender-mi-auto-uruguay',
    '/estafas-uruguay',
  ],
  // Quien busca el service tiene el auto: le sirven la pieza, el taller de la zona y lo que gasta por año.
  '/services-oficiales-de-autos-uruguay': [
    '/negocios-uruguay',
    '/repuestos-de-autos-uruguay',
    '/autos-usados-uruguay/precios',
    '/calculadora-de-patente-uruguay',
  ],
  '/que-revisar-al-comprar-un-auto-electrico-uruguay': [
    '/comparar-autos-electricos-uruguay',
    '/autos-usados-uruguay',
    '/autos-0km-uruguay',
    '/comprar-auto-con-deuda-uruguay',
    '/calculadora-de-patente-uruguay',
  ],
  '/comparar-autos-electricos-uruguay': [
    '/que-revisar-al-comprar-un-auto-electrico-uruguay',
    '/autos-0km-uruguay',
    '/impuesto-autos-electricos-uruguay',
    '/calculadora-de-patente-uruguay',
    '/que-auto-comprar-uruguay',
  ],
  '/autos-0km-uruguay': [
    '/comparar-autos-electricos-uruguay',
    '/autos-usados-uruguay',
    '/que-auto-comprar-uruguay',
    '/calculadora-de-patente-uruguay',
    '/impuesto-autos-electricos-uruguay',
    '/precio-de-la-nafta-uruguay',
  ],
  '/autos-usados-uruguay': [
    '/autos-0km-uruguay',
    '/oportunidades-autos-usados-uruguay',
    '/comprar-auto-con-deuda-uruguay',
    '/multas-de-transito-y-patente-uruguay',
    '/precio-de-la-nafta-uruguay',
    '/impuesto-autos-electricos-uruguay',
    '/libreta-de-conducir-uruguay',
  ],
  '/oportunidades-autos-usados-uruguay': [
    '/autos-usados-uruguay',
    '/comprar-auto-con-deuda-uruguay',
    '/multas-de-transito-y-patente-uruguay',
    '/precio-de-la-nafta-uruguay',
  ],
  // Motos usadas y el comparador de transporte.
  //
  // Las dos son páginas SIN barra de familia —motos es un directorio de una sola página y el
  // comparador no pertenece a ninguna familia porque sale de tres—, así que este bloque es la única
  // capa que las conecta con sus vecinas. En las páginas que SÍ tienen barra (autos, monopatines,
  // bicicletas) las dos ya viajan arriba, como grupo, y de ahí se excluyen acá solas:
  // `familiaNavRutas(path)` es lo primero que este módulo descarta.
  '/motos-usadas-uruguay': [
    '/conviene-auto-moto-o-omnibus-uruguay',
    '/autos-usados-uruguay',
    '/multas-de-transito-y-patente-uruguay',
    '/libreta-de-conducir-uruguay',
    '/precio-de-la-nafta-uruguay',
    '/estafas-uruguay',
  ],
  // El orden es el de la pregunta que sigue: primero de dónde salen los precios que la página
  // compara, después lo que cuesta tener el vehículo, y al final el presupuesto del mes.
  '/conviene-auto-moto-o-omnibus-uruguay': [
    '/motos-usadas-uruguay',
    '/autos-usados-uruguay',
    '/monopatines-electricos-uruguay',
    '/bicicletas-electricas-uruguay',
    '/precio-de-la-nafta-uruguay',
    '/multas-de-transito-y-patente-uruguay',
  ],
  // Cuánta nafta gastás depende de los kilómetros que hacés: la cuenta completa está del otro lado.
  '/precio-de-la-nafta-uruguay': [
    '/conviene-auto-moto-o-omnibus-uruguay',
    '/autos-usados-uruguay',
    '/multas-de-transito-y-patente-uruguay',
    '/impuesto-autos-electricos-uruguay',
    '/plan-de-vida-uruguay',
  ],
  // La patente y el seguro son dos de los cinco costos que el comparador suma.
  '/multas-de-transito-y-patente-uruguay': [
    '/conviene-auto-moto-o-omnibus-uruguay',
    '/autos-usados-uruguay',
    '/motos-usadas-uruguay',
    '/comprar-auto-con-deuda-uruguay',
    '/libreta-de-conducir-uruguay',
  ],
  // Quien está sacando la libreta todavía no eligió vehículo: es exactamente el lector del
  // comparador, y la categoría que necesita depende de lo que elija (A para auto, G1/G2 para moto).
  '/libreta-de-conducir-uruguay': [
    '/conviene-auto-moto-o-omnibus-uruguay',
    '/motos-usadas-uruguay',
    '/autos-usados-uruguay',
    '/multas-de-transito-y-patente-uruguay',
  ],
  '/comprar-auto-con-deuda-uruguay': [
    '/autos-usados-uruguay',
    '/oportunidades-autos-usados-uruguay',
    '/multas-de-transito-y-patente-uruguay',
  ],
  '/tarjetas-de-credito-uruguay': [
    '/conviene-comprar-en-cuotas',
    '/pagar-cuentas-con-tarjeta',
    '/tarjetas-de-debito-uruguay',
    '/mejores-bancos-uruguay',
    '/prestamos-uruguay',
    '/salud-financiera',
  ],
  '/tarjetas-de-debito-uruguay': [
    '/comprar-en-dolares-con-tarjeta-uruguay',
    '/tarjetas-de-credito-uruguay',
    '/tarjetas-sin-recibo-de-sueldo-uruguay',
    '/retirar-efectivo-uruguay',
    '/mejores-bancos-uruguay',
  ],
  // El costo de pagar afuera: la tarjeta, traer lo comprado y de dónde salen los dólares.
  '/comprar-en-dolares-con-tarjeta-uruguay': [
    '/tarjetas-de-debito-uruguay',
    '/importar',
    '/cobrar-en-dolares-gastar-en-pesos',
    '/tarjetas-de-credito-uruguay',
    '/apps-economia-uruguay',
  ],
  // Quien no cobra sueldo: lo que sigue es el ranking de débito (la mitad de la respuesta), el de
  // crédito, los descuentos que valen con débito y el préstamo, que pide los mismos papeles.
  '/tarjetas-sin-recibo-de-sueldo-uruguay': [
    '/tarjetas-de-debito-uruguay',
    '/tarjetas-de-credito-uruguay',
    '/que-banco-tiene-mas-descuentos-uruguay',
    '/prestamo-sin-recibo-de-sueldo-uruguay',
    '/facturar-en-monotributo-uruguay',
  ],
  '/mejores-bancos-uruguay': [
    '/tarjetas-de-credito-uruguay',
    '/tarjetas-de-debito-uruguay',
    '/comparativas',
    '/apps-economia-uruguay',
    '/salir-del-clearing',
  ],
  // Apps útiles: lo que sigue es plata (las de economía), trámites y el aviso de estafas.
  '/apps-utiles-uruguay': [
    '/apps-economia-uruguay',
    '/apps-hechas-en-uruguay',
    '/certificados-bps-uruguay',
    '/a-quien-le-reclamo-uruguay',
    '/estafas-uruguay',
  ],
  // Las apps que hacen desarrolladores de acá: lo que sigue son las oficiales, las de plata (que ya
  // tienen su sección de comunidad) y cómo ve la comunidad el trabajo en software.
  '/apps-hechas-en-uruguay': [
    '/publicar-app-uruguaya',
    '/nichos-de-apps-uruguay',
    '/juegos-hechos-en-uruguay',
    '/apps-utiles-uruguay',
    '/apps-economia-uruguay',
    '/mercado-it-uruguay',
    '/que-empresa-abrir-uruguay',
  ],
  // Los juegos de la misma colección: las apps, el trabajo en software y con qué jugarlos.
  '/juegos-hechos-en-uruguay': [
    '/apps-hechas-en-uruguay',
    '/publicar-app-uruguaya',
    '/mercado-it-uruguay',
    '/computadoras-usadas-uruguay',
  ],
  // Quien vino por las apps de plata casi siempre busca también las del Estado.
  '/apps-economia-uruguay': [
    '/apps-utiles-uruguay',
    '/apps-de-beneficios-uruguay',
    '/mejores-bancos-uruguay',
  ],
  // The three programmatic families are 1.250-odd URLs between them, so the
  // tail of a computed list repeats itself across hundreds of pages. Six
  // curated entries each cover the whole family through the prefix rule.
  '/historico': [
    '/dolar-hoy',
    '/por-que-sube-el-dolar',
    '/comparar',
    '/dolar/records',
    '/cotizacion',
    '/casas-de-cambio',
  ],
  '/casa': [
    '/casas-de-cambio',
    '/mejor-casa-de-cambio',
    '/historico',
    '/comparativas',
    '/sucursales',
    '/dolar-hoy',
  ],
  '/sucursal': [
    '/mapa',
    '/casa-de-cambio-cerca-de-mi',
    '/casas-de-cambio',
    '/mejor-casa-de-cambio',
    '/dolar-hoy',
  ],
  '/sucursales': [
    '/mapa',
    '/casa-de-cambio-cerca-de-mi',
    '/casas-de-cambio',
    '/mejor-casa-de-cambio',
    '/dolar-hoy',
  ],
  '/comparativas': [
    '/mejor-casa-de-cambio',
    '/casas-de-cambio',
    '/mejores-bancos-uruguay',
    '/tarjetas-de-credito-uruguay',
    '/dolar-hoy',
  ],
  // Paneles solares: quién los instala, la factura que quieren bajar, con qué plata, y dónde
  // ponerla si los paneles no convienen.
  '/herramientas/calculadora-paneles-solares': [
    '/paneles-solares-uruguay',
    '/factura-de-ute-uruguay',
    '/prestamos-uruguay',
    '/inversiones-uruguay',
  ],
  '/herramientas/calculadora-plazo-fijo': [
    '/inversiones-uruguay',
    '/impuestos-inversiones-uruguay',
    '/indicadores',
    '/salud-financiera',
  ],
  // IVA: the next question is how much of it comes back with a card, and what an import pays.
  '/herramientas/calculadora-iva': [
    '/descuento-de-iva-con-tarjeta-uruguay',
    '/impuesto-temu-uruguay',
    '/franquicia-aduana-uruguay',
  ],
  // Licencia: la página que explica cada regla, lo que se cobra al irse y el régimen propio de la
  // construcción, que la calculadora deja afuera.
  '/herramientas/calculadora-licencia-y-salario-vacacional': [
    '/salario-vacacional-uruguay',
    '/renunciar-al-trabajo-uruguay',
    '/licencia-de-la-construccion-uruguay',
  ],
  '/herramientas/calculadora-sueldo-liquido': [
    '/cuanto-me-tienen-que-pagar-uruguay',
    '/vivir-con-25000-pesos-uruguay',
    '/declaracion-de-irpf-uruguay',
    '/salud-financiera',
  ],
  '/alquilar-estando-en-clearing': [
    '/salir-del-clearing',
    '/alquilar-en-uruguay',
    '/alquileres-uruguay',
    '/saldar-deudas-uruguay',
  ],
  // El ranking de garantías y sus fichas: elegida la garantía, falta la casa y el contrato.
  '/mejores-garantias-de-alquiler-uruguay': [
    '/garantia-de-alquiler-uruguay',
    '/alquiler-ideal-uruguay',
    '/barrios-alquileres-uruguay',
    '/alquilar-sin-recibo-de-sueldo',
    '/desalojo-de-alquiler-uruguay',
    '/fletes-mudanzas-uruguay',
  ],
  // Páginas de precios por barrio (`/alquiler/<departamento>/<barrio>`).
  '/alquiler': [
    '/alquileres-uruguay',
    '/barrios-alquileres-uruguay',
    '/evolucion-precio-alquileres-uruguay',
    '/mejores-garantias-de-alquiler-uruguay',
    '/primer-alquiler-uruguay',
    '/alquilar-sin-recibo-de-sueldo',
  ],
  // El termómetro (y su informe mensual, que cuelga de la misma clave): la serie entera de cada
  // mercado y el aviso por aviso, que es lo que el veredicto resume.
  '/termometro-del-mercado-uruguay': [
    '/evolucion-precio-alquileres-uruguay',
    '/evolucion-precio-autos-usados-uruguay',
    '/evolucion-precio-viviendas-uruguay',
    '/cambios-de-precio-uruguay',
    '/historico',
  ],
  // Quien mira qué se vendió y a cuánto quiere lo que sigue a la venta y si los precios se mueven.
  '/avisos-vendidos-uruguay': [
    '/computadoras-usadas-uruguay',
    '/autos-usados-uruguay',
    '/alquileres-uruguay',
    '/venta-viviendas-uruguay',
    '/estafas-uruguay',
  ],
  // Quien mira qué le interesa a los demás sigue al directorio o a cómo se mueve su precio.
  '/lo-mas-visto-uruguay': [
    '/autos-usados-uruguay',
    '/alquileres-uruguay',
    '/venta-viviendas-uruguay',
    '/cambios-de-precio-uruguay',
    '/avisos-vendidos-uruguay',
  ],
  // Search and preparation are two parts of the same housing journey. Keep
  // both directions explicit instead of letting generic price keywords choose.
  '/alquileres-uruguay': [
    OPPORTUNITIES_PATH,
    '/inmobiliarias-uruguay',
    '/primer-alquiler-uruguay',
    '/fletes-mudanzas-uruguay',
    '/alquilar-en-uruguay',
    '/alquilar-sin-recibo-de-sueldo',
    '/alquilar-estando-en-clearing',
    '/comprar-o-alquilar-uruguay',
  ],
  [OPPORTUNITIES_PATH]: OPPORTUNITY_RELATED.rent,
  '/venta-viviendas-uruguay': [
    RENT_DEALS,
    PRESALE,
    OPPORTUNITIES_PATH,
    '/inmobiliarias-uruguay',
    '/comprar-o-alquilar-uruguay',
    '/deuda-de-gastos-comunes-uruguay',
    '/por-que-no-baja-el-alquiler-uruguay',
    '/limite-de-efectivo-uruguay',
    '/alquileres-uruguay',
  ],
  // Quien compara casas contenedor va a pagar una obra por etapas a una empresa que no conoce, y
  // después tiene que equiparla (26/12/2026).
  '/casas-contenedor-uruguay': [
    '/mejores-prestamos-uruguay',
    '/estafas-uruguay',
    '/equipar-casa-uruguay',
    '/paneles-solares-uruguay',
  ],
  '/contenedores-uruguay': [
    '/fletes-mudanzas-uruguay',
    '/estafas-uruguay',
    '/alquileres-uruguay',
    '/facturar-en-monotributo-uruguay',
  ],
  // Quien busca galpón está por mudar o abrir un negocio; quien compra uno, compara con alquilarlo y
  // suma la contribución (26/12/2026).
  '/depositos-y-galpones-en-alquiler-uruguay': [
    '/contenedores-uruguay',
    '/fletes-mudanzas-uruguay',
    '/que-empresa-abrir-uruguay',
    '/factura-de-ute-uruguay',
  ],
  '/depositos-y-galpones-en-venta-uruguay': [
    '/terrenos-en-venta-uruguay',
    '/contribucion-inmobiliaria-uruguay',
    '/mejores-prestamos-uruguay',
    '/que-empresa-abrir-uruguay',
  ],
  // Las viviendas en venta con un filtro puesto (docs/app/PAGINAS_DE_BUSQUEDA.md).
  '/casas-en-venta': SALE_SEARCH_RELATED,
  [RENT_DEALS]: SALE_SEARCH_RELATED.filter(to => to !== RENT_DEALS),
  [PRESALE]: SALE_SEARCH_RELATED.filter(to => to !== PRESALE),
  '/apartamentos-en-venta': SALE_SEARCH_RELATED,
  '/terrenos-en-venta-uruguay': LAND_SEARCH_RELATED.slice(1),
  '/oportunidades-terrenos-uruguay': LAND_SEARCH_RELATED.filter(
    to => to !== '/oportunidades-terrenos-uruguay'
  ),
  '/terrenos-en-venta': LAND_SEARCH_RELATED,
  '/chacras-en-venta': LAND_SEARCH_RELATED,
  '/campos-en-venta': LAND_SEARCH_RELATED,
  '/guias/comprar-un-terreno-uruguay': LAND_SEARCH_RELATED,
  '/inmobiliarias-uruguay': [
    '/alquileres-uruguay',
    '/venta-viviendas-uruguay',
    OPPORTUNITIES_PATH,
    '/primer-alquiler-uruguay',
    '/alquilar-en-uruguay',
    '/comprar-o-alquilar-uruguay',
  ],
  '/comprar-o-alquilar-uruguay': [
    '/venta-viviendas-uruguay',
    '/alquileres-uruguay',
    OPPORTUNITIES_PATH,
    '/por-que-no-baja-el-alquiler-uruguay',
    '/deuda-de-gastos-comunes-uruguay',
    '/limite-de-efectivo-uruguay',
  ],
  '/alquilar-en-uruguay': [
    '/alquileres-uruguay',
    OPPORTUNITIES_PATH,
    '/primer-alquiler-uruguay',
    '/fletes-mudanzas-uruguay',
    '/alquilar-sin-recibo-de-sueldo',
    '/alquilar-estando-en-clearing',
    '/pensiones-estudiantiles-uruguay',
  ],
  '/primer-alquiler-uruguay': [
    '/alquileres-uruguay',
    '/fletes-mudanzas-uruguay',
    OPPORTUNITIES_PATH,
    '/alquilar-en-uruguay',
    '/factura-de-ute-uruguay',
    '/factura-de-ose-uruguay',
    '/vivir-con-25000-pesos-uruguay',
  ],
  '/fletes-mudanzas-uruguay': [
    '/alquileres-uruguay',
    '/armadores-de-muebles-montevideo',
    '/primer-alquiler-uruguay',
    '/equipar-casa-uruguay',
    '/alquilar-en-uruguay',
    '/sillas-escritorio-uruguay',
  ],
  // Después de la mudanza viene armar lo que se compró: el flete trae las cajas, el armador las
  // arma, y equipar dice qué falta comprar.
  '/armadores-de-muebles-montevideo': [
    '/fletes-mudanzas-uruguay',
    '/equipar-casa-uruguay',
    '/alquileres-uruguay',
    '/primer-alquiler-uruguay',
    '/sillas-escritorio-uruguay',
  ],
  // Quien busca trabajo con urgencia (23/12/2026): los papeles que le van a pedir, vivir con poco, y no
  // caer en un aviso falso. Las vecinas de su tema ya las muestra «Más sobre este tema».
  '/conseguir-trabajo-uruguay': [
    '/carne-de-salud-uruguay',
    '/estafas-uruguay',
    '/precio-del-boleto-montevideo',
    '/libreta-de-conducir-uruguay',
    '/certificado-de-antecedentes-judiciales-uruguay',
    '/becas-para-estudiar-uruguay',
  ],
  '/donde-dejar-el-curriculum-uruguay': [
    '/carne-de-salud-uruguay',
    '/carne-de-manipulacion-de-alimentos-uruguay',
    '/estafas-uruguay',
    '/certificado-de-antecedentes-judiciales-uruguay',
    '/precio-del-boleto-montevideo',
    '/facturar-en-monotributo-uruguay',
  ],
  '/hacer-curriculum-uruguay': [
    '/carne-de-salud-uruguay',
    '/carne-de-manipulacion-de-alimentos-uruguay',
    '/libreta-de-conducir-uruguay',
    '/certificado-de-antecedentes-judiciales-uruguay',
    '/estafas-uruguay',
    '/precio-del-boleto-montevideo',
  ],
  '/llamados-publicos-uruguay': [
    '/certificado-de-antecedentes-judiciales-uruguay',
    '/carne-de-salud-uruguay',
    '/libreta-de-conducir-uruguay',
    '/renovar-cedula-de-identidad-uruguay',
    '/becas-para-estudiar-uruguay',
    '/estafas-uruguay',
  ],
  '/programas-de-empleo-uruguay': [
    '/becas-para-estudiar-uruguay',
    '/facturar-en-monotributo-uruguay',
    '/pensiones-estudiantiles-uruguay',
    '/carne-de-salud-uruguay',
    '/precio-del-boleto-montevideo',
    '/estafas-uruguay',
  ],
  '/ayuda-si-te-quedas-sin-techo-uruguay': [
    '/subsidio-de-alquiler-uruguay',
    '/primer-alquiler-uruguay',
    '/renovar-cedula-de-identidad-uruguay',
    '/carne-de-salud-uruguay',
    '/cooperativas-de-vivienda-uruguay',
    '/precio-del-boleto-montevideo',
  ],
  // Lo que r/uruguay dijo que le cambió la vida: el lector sigue comparando precios de compras de
  // la casa y del día a día. Ninguna ruta de su propio tema (alquiler y vivienda): «Más sobre este
  // tema» ya las muestra y RelatedPages las descartaría (temaVecinosRutas).
  // Quien recorre emprendimientos de Instagram está comprando algo chico o un regalo, y antes de
  // pagarle a una cuenta conviene saber qué hacer si sale mal.
  // Quien compara una computadora usada está por gastar en tecnología y le compra a un particular:
  // antes de pagar conviene saber qué hacer si sale mal, y si el precio de la tienda es real. Las
  // vecinas de su propio tema (celulares, la calculadora de importación, tiendas online) ya las
  // muestra «Más sobre este tema», y la tabla de componentes va en la barra de la familia: acá no
  // se repiten (RelatedPages las descartaría).
  // Quien compara una cortadora o un tractor está por equipar la casa y suele comprarle a un
  // particular o a una tienda que no conoce (4/12/2026).
  '/cortadoras-de-cesped-uruguay': [
    '/tiendas-online-uruguay',
    '/estafas-uruguay',
    '/cambios-de-precio-uruguay',
    '/ciberlunes-y-black-friday-uruguay',
  ],
  // Quien mira paneles está por pagar una obra grande en su casa: cómo financiarla, y qué hacer si
  // sale mal. La factura de UTE no va: es de su mismo tema y ya la muestra «Más sobre este tema».
  '/paneles-solares-uruguay': [
    '/mejores-prestamos-uruguay',
    '/estafas-uruguay',
    '/venta-viviendas-uruguay',
    '/equipar-casa-uruguay',
  ],
  '/paneles-solares-uruguay/equipos': [
    '/factura-de-ute-uruguay',
    '/estafas-uruguay',
    '/tiendas-online-uruguay',
    '/equipar-casa-uruguay/productos',
  ],
  '/computadoras-usadas-uruguay': [
    '/estafas-uruguay',
    '/ciberlunes-y-black-friday-uruguay',
    '/cambios-de-precio-uruguay',
    '/sillas-escritorio-uruguay',
    '/mercado-it-uruguay',
  ],
  '/laptops-usadas-uruguay': [
    '/precios-notebooks-usadas-uruguay',
    '/estafas-uruguay',
    '/ciberlunes-y-black-friday-uruguay',
    '/cambios-de-precio-uruguay',
    '/sillas-escritorio-uruguay',
  ],
  // Las dos páginas nuevas de la familia (24/11/2026): las mismas vecinas que el directorio. Las
  // hermanas de la familia y las del tema ya las muestran la barra y «Más sobre este tema».
  '/oportunidades-computadoras-usadas-uruguay': [
    '/estafas-uruguay',
    '/ciberlunes-y-black-friday-uruguay',
    '/cambios-de-precio-uruguay',
    '/sillas-escritorio-uruguay',
  ],
  '/precios-notebooks-usadas-uruguay': [
    '/ciberlunes-y-black-friday-uruguay',
    '/cambios-de-precio-uruguay',
    '/sillas-escritorio-uruguay',
    '/mercado-it-uruguay',
  ],
  // El armador, las ofertas de piezas y su análisis (23/12/2026): mismas vecinas.
  '/armar-pc-uruguay': [
    '/estafas-uruguay',
    '/tiendas-online-uruguay',
    '/ciberlunes-y-black-friday-uruguay',
    '/sillas-escritorio-uruguay',
  ],
  '/componentes-pc-uruguay': [
    '/estafas-uruguay',
    '/tiendas-online-uruguay',
    '/ciberlunes-y-black-friday-uruguay',
    '/cambios-de-precio-uruguay',
  ],
  '/analisis-computadoras-uruguay': [
    '/ciberlunes-y-black-friday-uruguay',
    '/cambios-de-precio-uruguay',
    '/tiendas-online-uruguay',
    '/mercado-it-uruguay',
  ],
  '/precios-componentes-pc-uruguay': [
    '/ciberlunes-y-black-friday-uruguay',
    '/cambios-de-precio-uruguay',
    '/sillas-escritorio-uruguay',
    '/estafas-uruguay',
  ],
  '/emprendimientos-de-instagram-uruguay': [
    '/tiendas-online-uruguay',
    '/estafas-uruguay',
    '/productos-que-te-cambian-la-vida-uruguay',
    '/ciberlunes-y-black-friday-uruguay',
    '/cambios-de-precio-uruguay',
  ],
  '/productos-que-te-cambian-la-vida-uruguay': [
    '/sillas-escritorio-uruguay',
    '/precios-de-supermercado-uruguay',
    '/ciberlunes-y-black-friday-uruguay',
    '/cambios-de-precio-uruguay',
    '/tiendas-online-uruguay',
    '/bicicletas-electricas-uruguay',
  ],
  '/herramientas/costo-de-vida': [
    OPPORTUNITIES_PATH,
    '/alquileres-uruguay',
    '/vivir-con-25000-pesos-uruguay',
    '/primer-alquiler-uruguay',
    '/alquilar-en-uruguay',
    '/pensiones-estudiantiles-uruguay',
  ],
  '/guias/garantias-de-alquiler-uruguay': [
    '/alquileres-uruguay',
    OPPORTUNITIES_PATH,
    '/alquilar-en-uruguay',
    '/primer-alquiler-uruguay',
    '/alquilar-sin-recibo-de-sueldo',
    '/alquilar-estando-en-clearing',
  ],
  '/guias/credito-hipotecario-uruguay': [
    '/venta-viviendas-uruguay',
    '/comprar-o-alquilar-uruguay',
    OPPORTUNITIES_PATH,
    '/deuda-de-gastos-comunes-uruguay',
    '/limite-de-efectivo-uruguay',
    '/alquileres-uruguay',
  ],
  // Sin curar, el motor le ofrecía sillas de escritorio y la factura de UTE: la
  // página habla de "estudiante", "beca" y "hogar", tokens que no comparte con
  // el resto de la familia de alquiler aunque el lector sea exactamente el mismo
  // —alguien que se muda y busca dónde vivir—.
  '/pensiones-estudiantiles-uruguay': [
    '/alquilar-en-uruguay',
    '/alquileres-uruguay',
    '/alquilar-sin-recibo-de-sueldo',
    '/alquilar-estando-en-clearing',
    '/vivir-con-25000-pesos-uruguay',
  ],
  '/prestamo-sin-recibo-de-sueldo-uruguay': [
    '/mejores-prestamos-uruguay',
    '/alquilar-sin-recibo-de-sueldo',
    '/salir-del-clearing',
    '/ley-de-usura-uruguay',
    '/prestamos-uruguay',
  ],
  '/prestamos-uruguay': [
    '/prestamo-sin-recibo-de-sueldo-uruguay',
    '/salir-del-clearing',
    '/saldar-deudas-uruguay',
    '/conviene-comprar-en-cuotas',
    '/tarjetas-de-credito-uruguay',
  ],
})

/** The curated neighbours for `clean`, resolved through the same longest-prefix rule as hubs. */
function curatedFor(clean: string, context: RelatedContext): Candidate[] {
  let key: string | undefined
  for (const candidate of Object.keys(CURATED)) {
    if (clean === candidate) {
      key = candidate
      break
    }
    if (clean.startsWith(`${candidate}/`) && candidate.length > (key?.length ?? 0)) key = candidate
  }
  if (!key) return []
  const targets =
    clean === OPPORTUNITIES_PATH
      ? context.operation === 'sale'
        ? OPPORTUNITY_RELATED.sale
        : context.mode === 'budget'
          ? OPPORTUNITY_RELATED.budget
          : OPPORTUNITY_RELATED.rent
      : (CURATED[key] ?? [])
  return (
    targets
      // A family key may legitimately list its own hub (`/casa` → `/historico`),
      // but never the page being viewed nor a hub the viewer is already inside.
      .filter(to => to !== clean && !clean.startsWith(`${to}/`))
      .map(to => CANDIDATES.find(c => c.to === to))
      .filter((c): c is Candidate => !!c)
  )
}

/**
 * The nav entry a route belongs to: exact hit, else the longest hub it sits
 * under. `/sucursal/brou-centro` resolves to `/sucursal`, which is what makes a
 * programmatic leaf inherit its family's section bonus.
 */
function sourceEntry(clean: string): Candidate | undefined {
  let best: Candidate | undefined
  for (const candidate of CANDIDATES) {
    if (candidate.to === clean) return candidate
    if (clean.startsWith(`${candidate.to}/`) && candidate.to.length > (best?.to.length ?? 0)) {
      best = candidate
    }
  }
  return best
}

/**
 * The pages worth reading after `path`, best first.
 *
 * Ranking, in one line: shared content words dominate, sharing a section breaks
 * near-ties, and sitemap priority breaks the rest. Tokens come from the **path
 * itself** as well as the matched nav entry, which is the trick that lets the
 * programmatic families work — `/casa/brou/comprar-dolares` has no entry of its
 * own, but its slug still says `casa`, `brou` and `dolar`, so it gets the casa
 * and dollar pages rather than a generic list.
 *
 * When the signal runs out the block gets SHORTER rather than padded with the
 * highest-priority pages on the site: three links a reader recognises as
 * relevant are worth more than six where half are the same two hubs that would
 * then appear under every thin page on the site. Padding only happens below
 * {@link MIN_RELATED}, where an almost-empty block would read as breakage, and
 * it draws from the top hit's own section so the filler at least stays on topic.
 */
export function relatedFor(path: string, limit = 6, context: RelatedContext = {}): RelatedPage[] {
  const clean = normalizeRelatedPath(path)
  const source = sourceEntry(clean)
  const tokens = new Set<string>([...contentTokens([clean]), ...(source?.tokens ?? [])])

  // Curated first, computed for the rest. Keeps the pages that actually carry
  // traffic hand-quality without anyone having to maintain 1.255 lists.
  const excluded = new Set(context.exclude ?? [])
  const pinned = curatedFor(clean, context).filter(c => !excluded.has(c.to))
  const pinnedSet = new Set(pinned.map(c => c.to))

  const scored = CANDIDATES.filter(
    c =>
      c.to !== clean && !clean.startsWith(`${c.to}/`) && !pinnedSet.has(c.to) && !excluded.has(c.to)
  )
    .map(candidate => {
      let signal = 0
      for (const token of tokens) {
        if (candidate.tokens.has(token)) signal += IDF.get(token) ?? 0
      }
      const sameSection = !!source && candidate.section === source.section
      return {
        candidate,
        signal,
        score: signal + (sameSection ? 1.5 : 0) + candidate.priority,
      }
    })
    .filter(
      row => row.signal >= MIN_SIGNAL || (!!source && row.candidate.section === source.section)
    )
    .sort(
      (a, b) =>
        b.score - a.score || b.signal - a.signal || a.candidate.to.localeCompare(b.candidate.to)
    )
  // Relative cutoff: keep only what is in the same league as the best hit. An
  // absolute threshold cannot work here because a page's best neighbour may
  // score 12 (`/importar/celulares`, a dense customs cluster) or 3 (a lone
  // calculator), and the sixth-best is worth showing in the first case and is
  // filler in the second.
  const top = scored[0]?.score ?? 0
  const kept = scored
    .filter(row => row.signal >= STRONG_SIGNAL || row.score >= top * RELEVANCE_FLOOR)
    .map(row => row.candidate)

  const picked: Candidate[] = [...pinned, ...kept].slice(0, limit)
  if (picked.length < MIN_RELATED) {
    const taken = new Set(picked.map(c => c.to))
    const theme = source?.section ?? picked[0]?.section
    const filler = CANDIDATES.filter(
      c => !taken.has(c.to) && c.to !== clean && !excluded.has(c.to)
    ).sort(
      (a, b) =>
        Number(b.section === theme) - Number(a.section === theme) ||
        b.priority - a.priority ||
        a.to.localeCompare(b.to)
    )
    for (const candidate of filler) {
      if (picked.length >= MIN_RELATED) break
      picked.push(candidate)
    }
  }

  return picked.map(({ to, labelKey, icon, sectionKey }) => {
    const item: RelatedPage = { to, labelKey, icon, sectionKey }
    if (to === OPPORTUNITIES_PATH) {
      if (
        matches(clean, ['/venta-viviendas-uruguay']) ||
        clean === '/guias/credito-hipotecario-uruguay'
      ) {
        item.query = { operation: 'sale' }
      } else if (clean === '/herramientas/costo-de-vida') {
        item.query = { operation: 'rent', mode: 'budget' }
      }
    }
    return item
  })
}
