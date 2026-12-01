// What the footer lists, out of everything `NAV_SECTIONS` holds.
//
// Until 2026-12-01 the footer printed every internal entry of every section: 279 links, a 5,578 px
// band at 1,249 px wide (29 % of the home page), with one column ("Vivienda, consumo y
// protección", 94 links) running 3,000 px on its own. Meanwhile GA4 counted 8 footer navigations
// in 28 days (2–29/11/2026) against 925 from page content and 75 from the header: nobody used the
// directory to navigate, it was a sitemap printed on every page.
//
// The pattern every large site converges on (and NN/G's "Footers 101": the full map belongs on its
// own page once a site passes ~25 pages, the footer keeps the top two levels): each section shows
// a handful of hand-picked pages and links to its part of /mapa-del-sitio for the rest. Crawlers
// lose nothing — /mapa-del-sitio lists every entry plus the catalogue leaves, and it is one click
// from every page — and the section anchors (`seccion-<id>`) make "the rest" one click too.
//
// The picks: the section's hub when it has one, then what readers open most (GA4 views, 28 days to
// 29/11/2026), then the pages whose sitemap priority is highest. Order is the order shown. A pick
// that leaves `siteNav.ts` is skipped at runtime and fails `tests/unit/footerNav.test.ts`.

import type { NavEntry, NavSection } from './siteNav'

/** Most links a section may show in the footer before its "see all" link. */
export const FOOTER_MAX_PER_SECTION = 6

/** Hand-picked footer entries per `NavSection.id`, in display order. */
export const FOOTER_PICKS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  market: ['/dolar-hoy', '/pizarra', '/historico', '/comparar', '/ultimos-cambios'],
  houses: [
    '/casas-de-cambio',
    '/mejor-casa-de-cambio',
    '/sucursales',
    '/mapa',
    '/casa-de-cambio-cerca-de-mi',
  ],
  tools: [
    '/herramientas',
    '/convertir',
    '/indicadores',
    '/directorios-uruguay',
    '/apps-utiles-uruguay',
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
    '/noticias',
    '/blog',
    '/economia-uruguay',
    '/videos-de-economia-uruguay',
    '/tendencias-uruguay',
  ],
  banking: [
    '/mejores-bancos-uruguay',
    '/descuentos-con-tarjeta-uruguay',
    '/tarjetas-de-credito-uruguay',
    '/tarjetas-de-debito-uruguay',
    '/cuenta-remunerada-uruguay',
  ],
  credit: [
    '/prestamos-uruguay',
    '/mejores-prestamos-uruguay',
    '/saldar-deudas-uruguay',
    '/conviene-comprar-en-cuotas',
    '/prestamo-hipotecario-uruguay',
  ],
  invest: [
    '/inversiones-uruguay',
    '/letras-de-regulacion-monetaria-uruguay',
    '/declaracion-de-irpf-uruguay',
    '/cuanto-me-tienen-que-pagar-uruguay',
    '/mercado-it-uruguay',
  ],
  imports: [
    '/importar',
    '/impuesto-temu-uruguay',
    '/franquicia-aduana-uruguay',
    '/envio-directo-o-casillero-uruguay',
    '/preguntas-frecuentes-aduana-uruguay',
  ],
  consumer: [
    '/alquileres-uruguay',
    '/autos-usados-uruguay',
    '/celulares-uruguay',
    '/precios-de-supermercado-uruguay',
    '/venta-viviendas-uruguay',
  ],
  connect: [
    '/desarrolladores',
    '/empresas',
    '/asistente-ia',
    '/datos-abiertos-uruguay',
    '/conectar',
  ],
  // The utility links people look for at the bottom of any site, and the map itself.
  site: ['/acerca', '/contacto', '/novedades', '/privacidad', '/terminos', '/mapa-del-sitio'],
})

export interface FooterSection {
  id: string
  titleKey: string
  entries: readonly NavEntry[]
  /** Every internal entry the section has, shown or not. */
  total: number
  /** Entries left for /mapa-del-sitio (0 = the footer shows the whole section). */
  hidden: number
  /** Show the "see all N pages" link: something is hidden and the section does not already link
   *  the map itself (Sitio lists "Mapa del sitio", and a second link there would say it twice). */
  seeAll: boolean
}

const SITEMAP_PATH = '/mapa-del-sitio'

/** Anchor of a section on /mapa-del-sitio. */
export const sitemapSectionAnchor = (id: string) => `seccion-${id}`

/**
 * The footer's view of the navigation: picked entries per section. A section with no picks (a new
 * one) shows its highest-priority entries, so it is never empty and never the whole list.
 */
export function footerSections(sections: readonly NavSection[]): FooterSection[] {
  return sections.map(section => {
    const internal = section.entries.filter(entry => entry.to)
    const byPath = new Map(internal.map(entry => [entry.to as string, entry]))
    const picks = FOOTER_PICKS[section.id]
    const entries = picks
      ? picks.flatMap(path => byPath.get(path) ?? [])
      : [...internal].sort((a, b) => (b.priority ?? 0.6) - (a.priority ?? 0.6))
    const shown = entries.slice(0, FOOTER_MAX_PER_SECTION)
    return {
      id: section.id,
      titleKey: section.titleKey,
      entries: shown,
      total: internal.length,
      hidden: internal.length - shown.length,
      seeAll: internal.length > shown.length && !shown.some(entry => entry.to === SITEMAP_PATH),
    }
  })
}
