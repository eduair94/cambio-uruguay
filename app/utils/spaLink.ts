// Which clicks on a plain `<a href>` may become a client-side navigation (plugins/spa-links.client.ts).
//
// The site renders internal links with NuxtLink, but not all of them: FAQ answers and guide prose
// arrive as HTML strings (`v-html`), and a few long lists draw bare `<a>` on purpose to stay light
// (GuideRowList, the /paginas directory, the «Más» menu foot). Each of those reloaded the whole
// app — header, theme, fonts, ads — to show a page the router already knew (owner, 2026-12-17:
// «evitar las recargas a toda costa»). This decides, without touching the DOM, whether one click
// is safe to hand to the router. Anything doubtful stays a normal browser navigation.

export interface SpaClick {
  /** The anchor's raw `href` attribute. */
  href: string | null
  /** The anchor's `target`, `download` and `rel` attributes. */
  target?: string | null
  download?: boolean
  rel?: string | null
  /** `data-no-spa` on the anchor or an ancestor: an author asking for a real page load. */
  optOut?: boolean
  /** The click itself. */
  button: number
  modified: boolean
  defaultPrevented: boolean
}

/** Paths a Vue page never answers: server routes, files and the build output. */
const SERVER_PATH =
  /^\/(?:api|_nuxt|__nuxt|__og-image__|_ipx|feeds|descargas|img|i18n-messages)(?:\/|$)/
/** A path ending in a file name (`/sitemap.xml`, `/llms.txt`, `/descargas/x.zip`). */
const FILE_PATH = /\/[^/]+\.[a-z0-9]{2,5}$/i

/**
 * The in-app path (`/x?y#z`) the router should take, or null to let the browser navigate.
 * `current` is `location.href`. Whether the path is a known route is the caller's last check.
 */
export function spaTarget(click: SpaClick, current: string): string | null {
  if (click.defaultPrevented || click.button !== 0 || click.modified || click.optOut) return null
  if (click.download) return null
  if (click.target && click.target !== '_self') return null
  if (click.rel && /\bexternal\b/i.test(click.rel)) return null
  const href = click.href?.trim()
  if (!href || href.startsWith('#')) return null

  let url: URL
  let here: URL
  try {
    here = new URL(current)
    url = new URL(href, here)
  } catch {
    return null
  }
  if (url.origin !== here.origin) return null
  if (SERVER_PATH.test(url.pathname) || FILE_PATH.test(url.pathname)) return null
  // Same page, another anchor: the browser scrolls, which is what the reader expects.
  if (url.pathname === here.pathname && url.search === here.search && url.hash) return null
  return `${url.pathname}${url.search}${url.hash}`
}
