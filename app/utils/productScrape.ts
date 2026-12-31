// Best-effort product metadata scraping for the import-cart "add from URL" flow.
//
// Two PURE helpers (no Vue/Nuxt/Node runtime) so they can be unit-tested and
// reused by the server endpoint (`server/api/import-preview.get.ts`):
//   - `isAllowedProductUrl` — an allowlist + SSRF guard run BEFORE any fetch.
//   - `parseProductHtml`    — pull title/image/price out of OpenGraph + JSON-LD.
//
// The endpoint only ever fetches hosts that pass `isAllowedProductUrl`, so the
// guard is the security boundary: https-only, a closed list of marketplace domains,
// and no credentials / IP-literal / loopback hosts. Scraping is best-effort — when a
// field is missing the caller falls back to manual entry.

/**
 * The marketplaces' own domains, one by one. A rule such as "the brand before a short suffix" also
 * accepts names that anybody can register, so a new country goes here by hand.
 */
const EBAY_DOMAINS = [
  'ebay.com',
  'ebay.at',
  'ebay.be',
  'ebay.ca',
  'ebay.ch',
  'ebay.co.nz',
  'ebay.co.uk',
  'ebay.com.au',
  'ebay.com.cn',
  'ebay.com.hk',
  'ebay.com.mx',
  'ebay.com.my',
  'ebay.com.sg',
  'ebay.de',
  'ebay.es',
  'ebay.fr',
  'ebay.ie',
  'ebay.in',
  'ebay.it',
  'ebay.nl',
  'ebay.ph',
  'ebay.pl',
  'ebay.us', // share links of the app
  'ebay.vn',
] as const
const PRODUCT_DOMAINS = [
  'amazon.com',
  'amazon.ae',
  'amazon.ca',
  'amazon.cn',
  'amazon.co.jp',
  'amazon.co.uk',
  'amazon.co.za',
  'amazon.com.au',
  'amazon.com.be',
  'amazon.com.br',
  'amazon.com.mx',
  'amazon.com.tr',
  'amazon.de',
  'amazon.eg',
  'amazon.es',
  'amazon.fr',
  'amazon.ie',
  'amazon.in',
  'amazon.it',
  'amazon.nl',
  'amazon.pl',
  'amazon.sa',
  'amazon.se',
  'amazon.sg',
  ...EBAY_DOMAINS,
  'mercadolibre.com',
  'mercadolibre.cl',
  'mercadolibre.co.cr',
  'mercadolibre.com.ar',
  'mercadolibre.com.bo',
  'mercadolibre.com.co',
  'mercadolibre.com.do',
  'mercadolibre.com.ec',
  'mercadolibre.com.gt',
  'mercadolibre.com.hn',
  'mercadolibre.com.mx',
  'mercadolibre.com.ni',
  'mercadolibre.com.pa',
  'mercadolibre.com.pe',
  'mercadolibre.com.py',
  'mercadolibre.com.sv',
  'mercadolibre.com.uy',
  'mercadolibre.com.ve',
  'mercadolivre.com', // share links of the Brazilian app
  'mercadolivre.com.br',
] as const

const isOn = (host: string, domains: readonly string[]) =>
  domains.some(domain => host === domain || host.endsWith(`.${domain}`))

/**
 * True when `raw` is an https URL on one of the marketplaces' own domains (subdomains allowed), with
 * no embedded credentials. This is the SSRF boundary: only matching URLs are ever fetched
 * server-side, and an IP literal or a loopback name is on no list.
 */
export function isAllowedProductUrl(raw: string): boolean {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return false
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false
  return isOn(url.hostname.toLowerCase(), PRODUCT_DOMAINS)
}

/**
 * True when `raw` is an allowlisted eBay item URL. eBay's Akamai bot shield 403s
 * a direct server fetch, so the endpoint routes these through a FlareSolverr
 * proxy (`ebayApiUrl`) instead of scraping the HTML itself.
 */
export function isEbayUrl(raw: string): boolean {
  if (!isAllowedProductUrl(raw)) return false
  try {
    return isOn(new URL(raw).hostname.toLowerCase(), EBAY_DOMAINS)
  } catch {
    return false
  }
}

/** Parsed product preview; every field is optional / best-effort. */
export interface ProductPreview {
  title?: string
  image?: string
  price?: number
  currency?: string
}

/** Decode the handful of HTML entities that show up in scraped meta content. */
function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim()
}

/** One attribute that names or fills a `<meta>`, any other quoted value, or the end of the tag. */
const META_PART =
  /(?<![\w-])(property|name|content)\s*=\s*(?:"([^"]*)"|'([^']*)')|"[^"]*"|'[^']*'|>/gi

/**
 * The page's `<meta>` contents by `property`/`name` in lower case, either attribute order; the first
 * non-empty one wins. Each tag is read once, so the time grows with the page and no faster.
 */
function metaContents(html: string): Map<string, string> {
  const found = new Map<string, string>()
  for (const tag of html.split(/<meta\b/i).slice(1)) {
    const names: string[] = []
    let content = ''
    for (const [part, attribute, double, single] of tag.matchAll(META_PART)) {
      if (part === '>') break
      if (!attribute) continue
      const value = double ?? single ?? ''
      if (attribute.toLowerCase() === 'content') content ||= value
      else names.push(value.toLowerCase())
    }
    if (content) for (const name of names) if (!found.has(name)) found.set(name, content)
  }
  for (const [name, content] of found) found.set(name, decodeEntities(content))
  return found
}

/**
 * The body of every `<name …>body</name>` whose opening tag matches `wanted`, in order, read once from
 * start to end. An opening that is not wanted is passed over alone, so a stray one hides nothing.
 */
function* bodies(html: string, name: 'script' | 'title', wanted = /^/): Generator<string> {
  // Past the last `>` no tag can close: without that tail every opening below finds its end.
  const page = html.slice(0, html.lastIndexOf('>') + 1)
  const opening = new RegExp(`<${name}\\b[^>]*>`, 'gi')
  const closing = new RegExp(`</${name}\\s*>`, 'gi')
  for (let start = opening.exec(page); start; start = opening.exec(page)) {
    if (!wanted.test(start[0])) continue
    closing.lastIndex = opening.lastIndex
    const end = closing.exec(page)
    if (!end) return
    yield page.slice(opening.lastIndex, end.index)
    opening.lastIndex = closing.lastIndex
  }
}

/** Coerce a price-ish string/number to a finite positive number, or undefined. */
function toPrice(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : undefined
  if (typeof value !== 'string') return undefined
  const n = Number.parseFloat(value.replace(/[^0-9.,]/g, '').replace(/,/g, ''))
  return Number.isFinite(n) && n > 0 ? n : undefined
}

/** Walk a parsed JSON-LD value looking for the first Product/Offer price. */
function priceFromJsonLd(node: unknown): { price?: number; currency?: string; title?: string } {
  const out: { price?: number; currency?: string; title?: string } = {}
  // Bounded recursion: a hostile (but allowlisted) page could nest JSON-LD deeply
  // enough to overflow the stack; cap depth and stop early once all fields are found.
  const MAX_DEPTH = 100
  const done = () => out.title != null && out.price != null && out.currency != null
  const visit = (n: unknown, depth: number) => {
    if (depth > MAX_DEPTH || done() || !n || typeof n !== 'object') return
    if (Array.isArray(n)) {
      for (const v of n) {
        if (done()) return
        visit(v, depth + 1)
      }
      return
    }
    const obj = n as Record<string, unknown>
    if (out.title == null && typeof obj.name === 'string') out.title = obj.name.trim()
    const offers = obj.offers
    const offerList = Array.isArray(offers) ? offers : offers ? [offers] : []
    for (const offer of offerList) {
      if (offer && typeof offer === 'object') {
        const o = offer as Record<string, unknown>
        if (out.price == null) out.price = toPrice(o.price)
        if (out.currency == null && typeof o.priceCurrency === 'string')
          out.currency = o.priceCurrency
      }
    }
    for (const v of Object.values(obj)) {
      if (done()) return
      visit(v, depth + 1)
    }
  }
  visit(node, 0)
  return out
}

const JSON_LD = /\btype=["']application\/ld\+json["']/i

/** Parse all `<script type="application/ld+json">` blocks, ignoring bad JSON. */
function parseJsonLd(html: string): { price?: number; currency?: string; title?: string } {
  const acc: { price?: number; currency?: string; title?: string } = {}
  for (const body of bodies(html, 'script', JSON_LD)) {
    try {
      const found = priceFromJsonLd(JSON.parse(body.trim()))
      acc.title = acc.title ?? found.title // keep the first non-empty values
      acc.price = acc.price ?? found.price
      acc.currency = acc.currency ?? found.currency
    } catch {
      // ignore malformed JSON-LD blocks
    }
  }
  return acc
}

/**
 * Map the eBay item resolver proxy's JSON response to a `ProductPreview`. The
 * proxy returns `{ success, title, image, price: { value, currency } }`; any
 * shape we don't recognise (or `success === false`) yields an empty object so
 * the caller falls back to manual entry.
 */
export function parseEbayApiJson(data: unknown): ProductPreview {
  const out: ProductPreview = {}
  if (!data || typeof data !== 'object') return out
  const obj = data as Record<string, unknown>
  if (obj.success === false) return out
  if (typeof obj.title === 'string' && obj.title.trim()) out.title = obj.title.trim()
  if (typeof obj.image === 'string' && obj.image.trim()) out.image = obj.image.trim()
  const price = obj.price
  if (price && typeof price === 'object') {
    const p = price as Record<string, unknown>
    const v = toPrice(p.value)
    if (v != null) out.price = v
    if (typeof p.currency === 'string' && p.currency.trim()) out.currency = p.currency.trim()
  }
  return out
}

/**
 * Best-effort product metadata from a page's HTML: OpenGraph meta first, then
 * JSON-LD `Product.offers`, then the `<title>` as a last-resort name. Returns an
 * empty object when nothing usable is found.
 */
export function parseProductHtml(html: string): ProductPreview {
  const out: ProductPreview = {}

  const meta = metaContents(html)
  out.title = meta.get('og:title')
  out.image = meta.get('og:image')

  const priceMeta = meta.get('product:price:amount') ?? meta.get('og:price:amount')
  const currencyMeta = meta.get('product:price:currency') ?? meta.get('og:price:currency')
  if (priceMeta) out.price = toPrice(priceMeta)
  if (currencyMeta) out.currency = currencyMeta.trim()

  if (out.title == null || out.price == null || out.currency == null) {
    const ld = parseJsonLd(html)
    out.title = out.title ?? ld.title
    out.price = out.price ?? ld.price
    out.currency = out.currency ?? ld.currency
  }

  if (out.title == null) {
    const heading = bodies(html, 'title').next().value
    if (heading) out.title = decodeEntities(heading)
  }

  // Drop undefined keys so an all-empty parse equals `{}`.
  const clean: ProductPreview = {}
  if (out.title) clean.title = out.title
  if (out.image) clean.image = out.image
  if (out.price != null) clean.price = out.price
  if (out.currency) clean.currency = out.currency
  return clean
}
