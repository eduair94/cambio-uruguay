// The key pages of each navigation topic, said once for every menu that cannot list them all.
//
// `NAV_SECTIONS` (utils/siteNav.ts) holds every page; three surfaces show only a few per topic:
//   - the footer (utils/footerNav.ts): the first `footerCount(id)` picks, primary entries included;
//   - the «Más» panel of the app bar (components/NavMoreMenu.vue): the first `MENU_PICKS` picks that
//     are not already in the bar, then up to `MENU_MORE` more in small type;
//   - the phone drawer (components/MobileNavList.vue): the same picks as the panel.
// Each of them ends with a link to the topic's part of /mapa-del-sitio, which lists everything.
//
// Until 2026-12-08 the «Más» panel printed all 283 entries at once (4,621 px inside a 792 px box)
// and the footer had its own list. The picks were the footer's (GA4 views, 28 days to 29/11/2026),
// extended for the topics split that day; order is the order shown. A pick that leaves
// `siteNav.ts` is skipped at runtime and fails `tests/unit/sectionPicks.test.ts`.
//
// PURE module (no Vue/Nuxt imports, relative imports only): the footer, the layout and vitest all
// import it.

import type { NavEntry, NavSection } from './siteNav'

/** Key pages the «Más» panel and the drawer show per topic. */
export const MENU_PICKS = 6
/** Further pages the «Más» panel lists in small type under the key ones. */
export const MENU_MORE = 8

/** Hand-picked key pages per `NavSection.id`, in display order. */
export const SECTION_PICKS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  market: [
    '/dolar-hoy',
    '/pizarra',
    '/historico',
    '/comparar',
    '/ultimos-cambios',
    '/dolar-blue-hoy',
    '/cotizaciones-de-la-region',
    '/por-que-sube-el-dolar',
    '/cotizacion-del-bcu',
  ],
  houses: [
    '/casas-de-cambio',
    '/mejor-casa-de-cambio',
    '/sucursales',
    '/mapa',
    '/casa-de-cambio-cerca-de-mi',
    '/casas-de-cambio-abiertas-fin-de-semana',
    '/casas-de-cambio-en-el-interior-uruguay',
    '/cobrar-giro-del-exterior-uruguay',
  ],
  banking: [
    '/mejores-bancos-uruguay',
    '/descuentos-con-tarjeta-uruguay',
    '/tarjetas-de-credito-uruguay',
    '/tarjetas-de-debito-uruguay',
    '/cuenta-remunerada-uruguay',
    '/comparativas',
  ],
  credit: [
    '/prestamos-uruguay',
    '/mejores-prestamos-uruguay',
    '/saldar-deudas-uruguay',
    '/conviene-comprar-en-cuotas',
    '/salir-del-clearing',
    '/ley-de-usura-uruguay',
  ],
  invest: [
    '/inversiones-uruguay',
    '/letras-de-regulacion-monetaria-uruguay',
    '/declaracion-de-irpf-uruguay',
    '/impuestos-inversiones-uruguay',
    '/que-empresa-abrir-uruguay',
    '/facturar-en-monotributo-uruguay',
  ],
  housing: [
    '/alquileres-uruguay',
    '/venta-viviendas-uruguay',
    '/donde-vivir-uruguay',
    '/primer-alquiler-uruguay',
    '/garantia-de-alquiler-uruguay',
    '/comprar-o-alquilar-uruguay',
  ],
  cars: [
    '/autos-usados-uruguay',
    '/cuanto-vale-mi-auto-uruguay',
    '/oportunidades-autos-usados-uruguay',
    '/calculadora-de-patente-uruguay',
    '/motos-usadas-uruguay',
    '/precio-de-la-nafta-uruguay',
  ],
  work: [
    '/conseguir-trabajo-uruguay',
    '/cuanto-me-tienen-que-pagar-uruguay',
    '/llamados-publicos-uruguay',
    '/cuando-se-cobra-el-aguinaldo-uruguay',
    '/indemnizacion-por-despido-uruguay',
    '/seguro-de-paro-uruguay',
  ],
  consumer: [
    '/precios-de-supermercado-uruguay',
    '/celulares-uruguay',
    '/equipar-casa-uruguay',
    '/computadoras-usadas-uruguay',
    '/cambios-de-precio-uruguay',
    '/tiendas-online-uruguay',
  ],
  imports: [
    '/importar',
    '/impuesto-temu-uruguay',
    '/franquicia-aduana-uruguay',
    '/envio-directo-o-casillero-uruguay',
    '/couriers-uruguay',
    '/preguntas-frecuentes-aduana-uruguay',
  ],
  claims: [
    '/factura-de-ute-uruguay',
    '/factura-de-ose-uruguay',
    '/a-quien-le-reclamo-uruguay',
    '/me-cobran-algo-que-no-autorice',
    '/defensa-al-consumidor-uruguay',
    '/estafas-uruguay',
  ],
  paperwork: [
    '/cuanto-sale-la-cedula-de-identidad-uruguaya',
    '/cuanto-sale-el-pasaporte-uruguayo',
    '/carne-de-salud-uruguay',
    '/certificado-de-antecedentes-judiciales-uruguay',
    '/apostillar-un-documento-uruguay',
    '/mudarme-a-uruguay-residencia',
  ],
  tools: [
    '/herramientas',
    '/convertir',
    '/indicadores',
    '/directorios-uruguay',
    '/apps-utiles-uruguay',
    '/mi-lista',
  ],
  learn: [
    '/guias',
    '/temas',
    '/glosario',
    '/preguntas-frecuentes',
    '/preguntas-economia-personal',
    '/mapa-de-temas',
  ],
  news: [
    '/actualidad',
    '/noticias',
    '/blog',
    '/economia-uruguay',
    '/videos-de-economia-uruguay',
    '/videos-de-tiktok-uruguay',
    '/tendencias-uruguay',
    '/temas-de-dinero-reddit',
  ],
  connect: [
    '/desarrolladores',
    '/empresas',
    '/asistente-ia',
    '/datos-abiertos-uruguay',
    '/conectar',
    '/newsletter',
  ],
  // The utility links people look for at the bottom of any site, and the map itself.
  site: ['/acerca', '/contacto', '/novedades', '/privacidad', '/terminos', '/mapa-del-sitio'],
})

const internalOf = (section: NavSection) => section.entries.filter(entry => entry.to)

/**
 * A topic's key pages, best first: its picks that exist, then (a new topic with no picks, or one
 * whose picks run short of `count`) its highest-priority pages, so a menu is never empty.
 */
export function sectionPicks(
  section: NavSection,
  count: number,
  include: (entry: NavEntry) => boolean = () => true
): NavEntry[] {
  const internal = internalOf(section).filter(include)
  const byPath = new Map(internal.map(entry => [entry.to as string, entry]))
  const picked = (SECTION_PICKS[section.id] ?? []).flatMap(path => byPath.get(path) ?? [])
  const rest = byPriority(internal.filter(entry => !picked.includes(entry)))
  return [...picked, ...rest].slice(0, count)
}

/** Highest sitemap priority first; equal priorities keep the order of `siteNav.ts`. */
function byPriority(entries: readonly NavEntry[]): NavEntry[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => (b.entry.priority ?? 0.6) - (a.entry.priority ?? 0.6) || a.index - b.index)
    .map(({ entry }) => entry)
}

/** One topic as the «Más» panel and the phone drawer show it. */
export interface MenuSection {
  section: NavSection
  /** Up to `MENU_PICKS` key pages, none of them already in the app bar. */
  picks: NavEntry[]
  /** Up to `MENU_MORE` further pages, by sitemap priority. */
  more: NavEntry[]
  /** Every internal page of the topic (the number «Ver las N páginas» promises). */
  total: number
  /** Pages the menu does not show: the «Ver las N páginas» link only appears when > 0. */
  hidden: number
}

const notInBar = (entry: NavEntry) => !entry.primary

/** The topics as the menus show them. Primary entries live in the app bar, not here. */
export function menuSections(sections: readonly NavSection[]): MenuSection[] {
  return sections.map(section => {
    const picks = sectionPicks(section, MENU_PICKS, notInBar)
    const more = byPriority(
      internalOf(section).filter(entry => notInBar(entry) && !picks.includes(entry))
    ).slice(0, MENU_MORE)
    const total = internalOf(section).length
    const shownInBar = internalOf(section).filter(entry => entry.primary).length
    return {
      section,
      picks,
      more,
      total,
      hidden: total - shownInBar - picks.length - more.length,
    }
  })
}

const trimSlash = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path)

/**
 * The topic the reader is in, and the entry that is the current page or its parent. `exact`
 * entries (the home) match by equality only; the rest also match as a path prefix on a segment
 * boundary, so `/dolar` never claims `/dolar-hoy` and the home never claims every page. The
 * longest match wins, so a hub and its child page never both read as current. `path` is the route
 * path as the router gives it (localized); `localize` turns an entry's `to` into the same form.
 * Moved here from MobileNavList.vue so the «Más» panel opens on the same topic.
 */
export function sectionOfPath(
  sections: readonly NavSection[],
  path: string,
  localize: (to: string) => string = to => to
): { sectionId: string; to: string; kind: 'page' | 'true' } | null {
  const current = trimSlash(path)
  let best: { sectionId: string; to: string; kind: 'page' | 'true'; length: number } | null = null
  for (const section of sections) {
    for (const entry of section.entries) {
      if (!entry.to) continue
      const href = trimSlash(localize(entry.to))
      const equal = current === href
      const prefix = !entry.exact && href !== '/' && current.startsWith(`${href}/`)
      if (!equal && !prefix) continue
      // Equality is always the longest possible match, so the length alone decides.
      if (!best || href.length > best.length) {
        best = {
          sectionId: section.id,
          to: entry.to,
          kind: equal ? 'page' : 'true',
          length: href.length,
        }
      }
    }
  }
  return best && { sectionId: best.sectionId, to: best.to, kind: best.kind }
}

/**
 * The same topic with the current page made visible: a reader on a page the menu does not list
 * still finds it there, marked as current, at the end of the further pages.
 */
export function withCurrentEntry(
  menu: MenuSection,
  currentTo: string | null | undefined
): MenuSection {
  if (!currentTo) return menu
  const shown = [...menu.picks, ...menu.more]
  if (shown.some(entry => entry.to === currentTo)) return menu
  const entry = menu.section.entries.find(e => e.to === currentTo && !e.primary)
  if (!entry) return menu
  return { ...menu, more: [...menu.more, entry], hidden: menu.hidden - 1 }
}
