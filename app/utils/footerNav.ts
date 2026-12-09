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
// a handful of hand-picked pages and links to the section's own page for the rest
// (/paginas/<tema>, `utils/sitePages.ts`, since 2026-12-09; it was its part of /mapa-del-sitio).
// Crawlers lose nothing — /mapa-del-sitio still lists every entry plus the catalogue leaves, one
// click from every page, and each section page lists all of its entries.
//
// The picks are the topic's key pages (utils/sectionPicks.ts), shared with the «Más» panel and the
// phone drawer. On 2026-12-08 the twelve sections became seventeen topics, so the footer shows four
// per topic instead of six (Sitio keeps its six: the legal pages live only here). A pick that
// leaves `siteNav.ts` is skipped at runtime and fails `tests/unit/sectionPicks.test.ts`.

import { sectionPicks } from './sectionPicks'
import type { NavEntry, NavSection } from './siteNav'

/** Most links a section shows in the footer before its "see all" link. */
export const FOOTER_MAX_PER_SECTION = 4

/** Sections that show more than `FOOTER_MAX_PER_SECTION` (the legal and contact links). */
const FOOTER_MAX_OVERRIDE: Readonly<Record<string, number>> = Object.freeze({ site: 6 })

/** How many links `id` shows in the footer. */
export const footerCount = (id: string) => FOOTER_MAX_OVERRIDE[id] ?? FOOTER_MAX_PER_SECTION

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
    const shown = sectionPicks(section, footerCount(section.id))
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
