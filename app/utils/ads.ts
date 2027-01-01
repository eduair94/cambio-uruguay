// Where an ad may appear, and how many of them.
//
// Auto ads hand placement to Google on every page the loader script reaches.
// That is what reads as invasive: a vignette between two page loads, a unit
// wedged into a calculator's result, an ad inside the embeddable /widget that
// renders on somebody else's site. This module is the opposite contract — the
// site decides per route whether an ad is allowed at all and how dense it may
// get, and the only ads it renders are reserved, lazy, in-flow slots.
//
// The revenue side of the trade: a page that keeps its tool usable keeps its
// sessions, and a slot that is actually seen earns more than three that are
// scrolled past. Density is therefore lowest exactly where the visit has a job
// to finish, and normal on the long articles people read to the end.
//
// PURE (no Vue/Nuxt imports) so the layout, plugins and tests all share it.

import { isBareRoute } from './bareRoutes'
import { PREFIXED_LOCALE_CODES } from './locales'

/**
 * Locale prefixes the router can put in front of a path — every one of them, the
 * machine-translated locales included: `/fr/pizarra` must keep the pizarra's no-ads rule.
 */
const LOCALE_PREFIXES = PREFIXED_LOCALE_CODES.map(code => `/${code}`)

/**
 * Locales whose pages may not carry Google ad code at all, whatever the route.
 *
 * AdSense only serves ads on pages whose content is primarily in one of its supported languages,
 * and the Publisher Policies forbid the code on any other page (support.google.com/adsense/answer/9727,
 * read 2026-11-06: 50 languages, Persian is not one of them). The body translation of 2026-11-04
 * publishes `/fa/*` pages that are 97 % Persian, indexable and in their own sitemap, so the rule
 * cannot depend on the route table — it is a property of the language. A violation is charged to
 * the account, not to the page.
 *
 * Adding a locale to `utils/locales.ts` forces a decision here: `ads.test.ts` checks every prefixed
 * locale against Google's list.
 */
export const ADSENSE_UNSUPPORTED_LOCALES: readonly string[] = Object.freeze(['fa'])

/** True when `path` is served in a language AdSense does not support (`/fa`, `/fa/...`). */
export function inUnsupportedAdLanguage(path: string): boolean {
  const clean = path.split('?')[0] ?? ''
  return ADSENSE_UNSUPPORTED_LOCALES.some(
    code => clean === `/${code}` || clean.startsWith(`/${code}/`)
  )
}

/**
 * Routes that carry no ads at all.
 *
 * Two reasons, both of which cost more than an impression is worth:
 *   - the page is the conversion (contacto, newsletter, the account flow) and
 *     an ad there sells the visit to somebody else for a few cents;
 *   - the page is plumbing (offline shell, scraper status) with no reader.
 *
 * The chrome-free routes (/widget, /pizarra) are excluded separately via
 * `isBareRoute`, which is also what keeps the loader script off them.
 */
const NO_ADS = [
  // A saved selection is a hand-off to the content, not an editorial ad surface.
  '/s',
  '/alquiler-ideal-uruguay',
  // Someone who may sleep outside tonight and needs a phone number: nothing goes in the way.
  '/ayuda-si-te-quedas-sin-techo-uruguay',
  // The CV builder is a form with a sheet beside it.
  '/hacer-curriculum-uruguay',
  '/cuenta',
  '/conectar',
  '/buscar-con-ia',
  '/asistente-ia',
  '/contacto',
  // The withdrawal form of Ley 17.250 art. 16.
  '/boton-de-arrepentimiento',
  // El registro de mejoras: una página de confianza, no una superficie para anuncios.
  '/novedades',
  // Presents the four sites of the family as equals; ads would make it look like one.
  '/proyectos',
  '/offline',
  '/estado',
  // The owner's Search Console dashboard. One reader, logged in, and an ad next to the keyword
  // table would be an impression sold to nobody.
  '/estadisticas-de-busqueda',
  // El ranking privado de páginas: mismo lector, misma razón.
  '/estadisticas-por-pagina',
  // El tablero privado de uso: mismo lector, misma razón.
  '/estadisticas-de-uso',
  // La encuesta de alquileres: una conversación de un minuto, no una página para monetizar. Y su
  // panel privado.
  '/opinion-alquileres',
  '/opiniones-alquileres',
  // La opinión detallada del sitio: un formulario, no una página para monetizar.
  '/opinion-detallada',
  '/contactos-comerciales',
  // El panel de dueños e inmobiliarias y sus informes: la herramienta de trabajo de quien entró.
  '/panel-inmobiliario',
  // Los hilos de Reddit para contestar: casi todo el texto es de Reddit citado, y AdSense trata un
  // anuncio al lado de contenido ajeno como contenido raspado — una sanción a la cuenta, no a la página.
  '/oportunidades-reddit',
  // El media kit: la página ES la conversión (un anunciante leyendo condiciones), y un anuncio de
  // AdSense al lado de "qué no vendemos" es exactamente lo que no vendemos.
  '/publicidad',
] as const

/**
 * Routes that carry no ads **themselves**, but whose children may.
 *
 * `/newsletter` is the signup form — the conversion, so no ads. Everything
 * below it is the opposite kind of page: `/newsletter/archivo` and each
 * `/newsletter/<fecha>` issue are long reads a visitor arrives at from search,
 * with no form to protect. Prefix-matching them into NO_ADS would silently
 * de-monetise the fastest-growing content surface on the site — one new page a
 * day, every day — which is why the distinction is exact-vs-prefix rather than
 * one more entry in the list above.
 */
const NO_ADS_EXACT = ['/newsletter'] as const

/**
 * The calculators, and why they are ad-free rather than merely light.
 *
 * `/herramientas` itself is a directory — a list of links, and a fine place
 * for one unit. Everything below it is an instrument: you type a number in,
 * read a number out, change the number, read again. Auto ads place by reading
 * the DOM, so on a page whose DOM *is* a form the placement lands between the
 * inputs and the result — which is both the worst thing to interrupt and the
 * easiest thing to mis-tap. `light` would not help: density only changes how
 * many MANUAL units render, and while the loader is on the page the automatic
 * ones are Google's call. Only `none` keeps the loader off.
 *
 * The switch (`NUXT_PUBLIC_ADS_TOOLS`, {@link AdPolicyOptions.toolsAds}) is the
 * way back, and it is OFF by default. It only makes sense once the owner has
 * excluded these URLs from Auto Ads in the AdSense console — there is no API
 * for that, so code cannot check it. With the exclusion in place the loader
 * serves only the manual unit the site placed: ONE, rendered by
 * `components/ToolShell.vue` after the result and its explainer, never between
 * the inputs and the result. Turning the switch on without the exclusion is
 * exactly the August problem again. See docs/seo/adsense-growth-loop.md.
 */
function isCalculator(path: string): boolean {
  return path.startsWith('/herramientas/')
}

/** True on a calculator page (`/herramientas/<x>`, any locale), never on the `/herramientas` index. */
export function isCalculatorPath(path: string): boolean {
  return !isBareRoute(path) && isCalculator(normalizeAdPath(path))
}

/** What the public runtime config can change in this policy. Every option defaults to off. */
export interface AdPolicyOptions {
  /**
   * `NUXT_PUBLIC_ADS_TOOLS`: the calculators go from `none` to `light` — the loader plus one
   * manual unit. Only after their URLs are excluded from Auto Ads in the console (see
   * {@link isCalculator}).
   */
  toolsAds?: boolean
}

/**
 * Reads an on/off switch from the public runtime config. Baked at build it arrives as the raw
 * string (`'1'`); overridden at runtime Nitro parses the env with `destr`, so the same `1` arrives
 * as the number 1 and `true` as the boolean. Anything else — empty, `0`, a typo — is off.
 */
export function adsFlagOn(value: unknown): boolean {
  if (value === true || value === 1) return true
  if (typeof value !== 'string') return false
  return ['1', 'true', 'on', 'yes', 'si', 'sí'].includes(value.trim().toLowerCase())
}

/**
 * Tool and rate surfaces: one slot, after the content, never inside it.
 *
 * These are the pages someone opens to answer a question in ten seconds — a
 * quote, a conversion, a branch on a map, a calculator result. Interrupting
 * that is how a comparison site trains people to use a different one.
 */
const LIGHT = [
  '/autos-usados-uruguay/comparar',
  // El comparador de avisos de motos (23/11/2026): la misma herramienta, la misma unidad única.
  '/motos-usadas-uruguay/comparar',
  // La mesa de leads: el visitante filtra y lee la tabla; una sola unidad, después.
  '/contactos-inmobiliarios-uruguay',
  '/contactos-autos-uruguay',
  '/contactos-productos-uruguay',
  '/',
  // Un planificador es un instrumento: una sola unidad, que no se meta en la tabla.
  '/meal-prep-uruguay',
  // El comparador de transporte es lo mismo: la página ES la calculadora, y el visitante mueve
  // controles y mira cómo cambia el gráfico. Una unidad metida en el medio de eso rompe justo lo
  // que la persona vino a hacer.
  '/conviene-auto-moto-o-omnibus-uruguay',
  '/dolar-hoy',
  '/dolar',
  '/cotizacion',
  '/convertir',
  '/comparar',
  '/comparar-plataformas-dolar-uruguay',
  '/mejor-casa-de-cambio',
  '/casa',
  '/casas-de-cambio',
  '/casa-de-cambio-cerca-de-mi',
  // La cobertura por departamento (2/12/2026) es el registro de sucursales ordenado por alcance:
  // dos tablas que se escanean y se cierran, no una lectura larga. Una unidad después del
  // contenido, como las demás superficies de datos del directorio.
  '/casas-de-cambio-en-el-interior-uruguay',
  // El registro del BCU (11/12/2026): una lista de habilitados con filtros, que se escanea y se
  // cierra. Una unidad después del contenido, como el resto del directorio de casas.
  '/casas-de-cambio-habilitadas-bcu',
  '/sucursales',
  '/frontera',
  '/mapa',
  '/historico',
  '/indicadores',
  '/herramientas',
  '/directorios-uruguay',
  '/avanzado',
  '/buscar',
  '/mi-lista',
  '/mapa-del-sitio',
  '/desarrolladores',
  '/estadisticas-del-sitio',
  '/analiticas',
  '/ultimos-cambios',
] as const

export type AdDensity = 'none' | 'light' | 'normal'

/** Strips the query, a trailing slash and the locale prefix. `/en/mapa` → `/mapa`. */
export function normalizeAdPath(path: string): string {
  const clean = (path.split('?')[0] ?? '').replace(/\/+$/, '') || '/'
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

/**
 * How heavily `path` may be monetised. Content pages default to `normal`: they
 * are the long reads where an in-flow unit is ordinary and expected.
 */
export function adDensityForPath(path: string, options: AdPolicyOptions = {}): AdDensity {
  if (isBareRoute(path)) return 'none'
  if (inUnsupportedAdLanguage(path)) return 'none'
  const clean = normalizeAdPath(path)
  if (NO_ADS_EXACT.includes(clean as (typeof NO_ADS_EXACT)[number])) return 'none'
  if (matches(clean, NO_ADS)) return 'none'
  if (isCalculator(clean)) return options.toolsAds ? 'light' : 'none'
  if (clean === '/' || matches(clean, LIGHT)) return 'light'
  return 'normal'
}

/** True when the route may load the AdSense loader script at all. */
export function adsAllowed(path: string, options: AdPolicyOptions = {}): boolean {
  return adDensityForPath(path, options) !== 'none'
}

/**
 * Slot ceiling per route. Deliberately small: two units on a 3.000-word guide,
 * one everywhere else. Auto ads have no such ceiling, which is the point.
 */
export function maxAdSlots(density: AdDensity): number {
  if (density === 'normal') return 2
  if (density === 'light') return 1
  return 0
}

/**
 * Where the one unit of a directory goes: in the grid, as a full row, after this many listings.
 *
 * A directory is `normal` density, but until 2026-10-31 it spent its second unit nowhere: the only
 * ad was the layout's close, and a directory's close sits under 24 cards, the pagination and a
 * table of prices per model. Measured on 28 days to 30/10/2026: 0,3 ad impressions per view on
 * the cars and rentals directories against 5 on a guide. On a phone the unit comes after the
 * first four listings, not before them: the reader saw what they came for before anything else.
 * On a wider grid `dense` packing fills the row above it, so it always sits between two full
 * rows. Only in page mode (components/feed/Ad.vue).
 */
export const FEED_AD_AFTER = 4
