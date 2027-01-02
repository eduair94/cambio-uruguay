/**
 * Machine translation of whole pages, at the HTML level. PURE (no Vue, no Nuxt, no DOM): the
 * server plugin, the browser plugin, the API and the translation job all share it.
 *
 * Why at the HTML level. Most of the site is Spanish written straight into ~300 page templates
 * (≈860.000 characters measured 2026-11-04) and ~12 MB of TypeScript content (guides, FAQs,
 * catalogues). Moving all of that into vue-i18n keys is a rewrite of the site; translating what
 * the page RENDERS is not. The unit is a DOM text node (or a translatable attribute), so the
 * server — which sees an HTML string — and the browser — which sees a DOM — cut the page into
 * exactly the same pieces and agree on every key.
 *
 * Numbers are not part of a key. "Hoy el dólar está a 40,63" and "… a 40,71" are one entry,
 * "Hoy el dólar está a {0}", and the live figure is put back into the translation. Without it,
 * every sentence carrying a rate would miss the memory each time the rate moved.
 */

import { EXTRA_LOCALE_CODES, LOCALE_PREFIX_RE, hasExtraLocales } from './locales'
import { hasPendingI18nCanonical, isLocalizedRoute } from './localizedRoutes'

/**
 * Locales whose pages are machine-translated in full (on top of their vue-i18n chrome): every
 * locale but Spanish, in the order the job fills them — the languages of who comes to Uruguay to
 * visit or to stay first (Brazil and Argentina speak Portuguese and Spanish; the rest by the
 * size of the communities and of the tourism). tests/unit/autoTranslate.test.ts checks that no
 * locale of utils/locales.ts is left out.
 */
export const AUTO_TRANSLATE_LOCALES: readonly string[] = Object.freeze([
  'en',
  'pt',
  'fr',
  'de',
  'it',
  'ru',
  'zh',
  'uk',
  'nl',
  'pl',
  'ja',
  'ko',
  'tr',
  'ca',
  'ro',
  'sv',
  'da',
  'no',
  'fi',
  'el',
  'cs',
  'sk',
  'hu',
  'bg',
  'hr',
  'sl',
  'lt',
  'lv',
  'et',
  'hi',
  'id',
  'ms',
  'vi',
  'th',
  'ar',
  'fa',
  'ur',
  'he',
])

/**
 * Share of a page's Spanish text (by characters) that must have a translation before the page is
 * served translated in that locale and offered in the language menu (and, in a locale of
 * `CANONICAL_TRANSLATION_LOCALES`, stops pointing its canonical at the Spanish URL and enters the
 * sitemap).
 */
export const AUTO_TRANSLATE_THRESHOLD = 0.9

/**
 * The machine-translated locales whose pages may be canonical of themselves (hreflang, sitemap).
 * Every other locale is still translated and still offered in the language menu, but its URL
 * points the canonical at the Spanish page.
 *
 * WHY (2026-12-01). Google showed the translations to people searching IN SPANISH FROM URUGUAY:
 * 55.697 of the site's Uruguayan impressions in 28 days (3–30/11, 7,6 %, up from 1–2 % in October
 * to 5,5 % in the last week) went to /en, /hi, /ru, /vi… URLs, with 68 clicks — a CTR of 0,12 %
 * against 0,28 % for the Spanish pages. For some pages the translation had replaced the Spanish
 * result outright: /cuando-se-cobra-el-aguinaldo-uruguay 106 Spanish impressions and 913 Russian,
 * /herramientas/conversor-de-monedas 302 and 2.498 Hindi, /guias/precio-del-oro-en-uruguay 41 and
 * 2.261 English. A translated page keeps prices, names and numbers in Spanish, and hreflang is a
 * hint: Google read them as the same page and sometimes picked the translation. Outside Uruguay
 * the translations brought 114 clicks: 83 Portuguese from Brazil, 9 English and ~20 for the other
 * 34 languages. Portuguese keeps its own canonical; English stays canonical only where it is
 * written in vue-i18n (`isLocalizedRoute`), which never depended on the machine translation.
 * Data: docs/seo/data/analisis-2026-12-01/ (gitignored).
 */
export const CANONICAL_TRANSLATION_LOCALES: readonly string[] = Object.freeze(['pt'])

/** Whether the machine translation of a page into `locale` may be canonical of itself. */
export function isCanonicalTranslation(locale: string, state: PageTranslationState): boolean {
  return (
    !state.embargoed &&
    state.translated.includes(locale) &&
    CANONICAL_TRANSLATION_LOCALES.includes(locale)
  )
}

/**
 * Page families served translated only in English and Portuguese: in the 36 extra locales their
 * URL redirects to the Spanish page (`untranslatedRedirect`), the language menu does not offer
 * them and the translation job does not pay to translate them.
 *
 * WHY (2026-12-21). The page of one branch of a store with card discounts
 * (`/descuentos-con-tarjeta-uruguay/local/<id>`, ~5.000 of them) is a template around the
 * store's data, so once the template was translated the job carried 1.078 of them over 90 % in
 * all 38 locales — 41.000 URLs, every one a full SSR (~1,5 s on the origin) of a page whose
 * canonical is the Spanish one. Crawlers walked them through the language menu: 60 seconds of
 * origin traffic held 481 requests for these pages in an extra locale, 30 % of everything the
 * app served, with the four workers at ~140 % CPU each. The discounts are for cards of Uruguayan
 * banks, so a reader of a Japanese or Arabic version is not a reader we lose. Portuguese is
 * canonical of itself (`CANONICAL_TRANSLATION_LOCALES`) and English always answered, so both
 * stay exactly as they were.
 *
 * The page of one video (`/videos/<slug>`, 2027-01-01) is the same case: the summary of a video in
 * Spanish that only helps somebody who understands it, and several new ones a day. The weekly
 * summary under `/videos/semana` is translated to every language.
 */
const CORE_LOCALES_ONLY: readonly RegExp[] = Object.freeze([
  /^\/descuentos-con-tarjeta-uruguay\/local\//,
  /^\/videos\/(?!semana(?:\/|$))/,
])

/**
 * The locales a page is translated into: the ones at `AUTO_TRANSLATE_THRESHOLD` now, and the ones
 * it had `reached` before. A page that changes is read again and its new text waits its turn in
 * the queue; without the second half the page left the language meanwhile, and its URL answered a
 * 301 to the Spanish page that browsers keep for a day (2026-12-23: 141 pages in French, the
 * rental directory among them). New text in Spanish on a translated page is the lesser harm.
 */
export function pageLocales(page: {
  cov?: Record<string, number>
  reached?: readonly string[]
}): string[] {
  const now = Object.entries(page.cov ?? {})
    .filter(([, share]) => share >= AUTO_TRANSLATE_THRESHOLD)
    .map(([locale]) => locale)
  return [...new Set([...now, ...(page.reached ?? [])])]
}

/** Whether the page is served translated only in English and Portuguese. */
export function isCoreLocalesOnly(path: string): boolean {
  return CORE_LOCALES_ONLY.some(pattern => pattern.test(path))
}

/**
 * The translated locales a page is SERVED in: `translated` (from the translation memory) minus
 * the extra locales of a `CORE_LOCALES_ONLY` family.
 */
export function servedTranslations(path: string, translated: readonly string[]): string[] {
  return isCoreLocalesOnly(path)
    ? translated.filter(locale => !EXTRA_LOCALE_CODES.includes(locale))
    : [...translated]
}

export function isAutoTranslateLocale(code: string | null | undefined): boolean {
  return !!code && AUTO_TRANSLATE_LOCALES.includes(code)
}

/** 53-bit string hash (cyrb53), base 36. Sync and identical in Node and the browser. */
export function hashText(text: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index)
    h1 = Math.imul(h1 ^ code, 2654435761)
    h2 = Math.imul(h2 ^ code, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

/** What a text node reads like once whitespace is collapsed — the DOM-independent form. */
export function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

const NUMBER = /\d+(?:[.,:/]\d+)*/g

/** Whether a normalized segment is prose worth translating. */
export function isTranslatable(text: string): boolean {
  if (text.length < 2 || text.length > 5000) return false
  // At least two letters, and at least one lowercase one: "USD", "BROU" or "$U 40,63" are not
  // sentences, and Google would only mangle them.
  const letters = text.match(/\p{L}/gu)
  if (!letters || letters.length < 2) return false
  if (!/\p{Ll}/u.test(text)) return false
  if (/^(?:https?:\/\/|www\.)\S+$/i.test(text)) return false
  if (/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(text)) return false
  return true
}

export interface SegmentKey {
  /** Hash of `template`: the memory's key. */
  hash: string
  /** The text with every number replaced by {0}, {1}… */
  template: string
  /** The numbers, in order, to put back into a translation. */
  numbers: string[]
}

export function segmentKey(normalized: string): SegmentKey {
  const numbers: string[] = []
  const template = normalized.replace(NUMBER, match => `{${numbers.push(match) - 1}}`)
  return { hash: hashText(template), template, numbers }
}

/** A stored translation with the live numbers back in; null when a placeholder is missing. */
export function fillTemplate(template: string, numbers: readonly string[]): string | null {
  let broken = false
  const out = template.replace(/\{(\d+)\}/g, (_, index: string) => {
    const value = numbers[Number(index)]
    if (value === undefined) broken = true
    return value ?? ''
  })
  return broken ? null : out
}

/** Translate one normalized text through a hash → template map; null when there is no entry. */
export function translateSegment(
  normalized: string,
  translations: ReadonlyMap<string, string> | Record<string, string>
): string | null {
  if (!isTranslatable(normalized)) return null
  const key = segmentKey(normalized)
  const stored =
    translations instanceof Map
      ? translations.get(key.hash)
      : (translations as Record<string, string>)[key.hash]
  if (typeof stored !== 'string') return null
  // A stored translation with brackets the Spanish lacks is Google filling a gap ("[link
  // missing]", "[inserir endereço de e-mail aqui]"): served in Spanish instead. The job refuses
  // them since 2026-11-08 (`bracketsKept` in scripts/i18n/lib/machine-translate.mjs); this check
  // also covers the ~1.000 rows it had already stored, from the first render after a deploy.
  if (addsBrackets(stored, key.template)) return null
  const filled = fillTemplate(stored, key.numbers)
  return filled === null ? null : keepLeadingPunctuation(normalized, filled)
}

/**
 * A text node that starts with punctuation is the rest of a sentence cut by an element: "…las
 * apps <a>Bankos</a> y <a>Tengui</a>; podés agregar…" leaves "; podés agregar…" as its own
 * segment. Google drops that leading mark ("Você pode adicionar…") and the page read
 * "TenguiVocê pode" (/pt/descuentos-con-tarjeta-uruguay, 2026-12-21). The mark the Spanish
 * starts with is put back, with the space after it, when the translation lost it.
 */
export function keepLeadingPunctuation(source: string, translated: string): string {
  const lead = /^[;:,.)\]»”’]+\s*/.exec(source)?.[0]
  if (!lead) return translated
  const mark = lead.trim()
  if (translated.startsWith(mark)) return translated
  return lead + translated.trimStart()
}

/** Whether `text` has more `[` or `]` than `source`. Same rule as the job's `bracketsKept`. */
export function addsBrackets(text: string, source: string): boolean {
  const count = (value: string, char: string) => value.split(char).length - 1
  return count(text, '[') > count(source, '[') || count(text, ']') > count(source, ']')
}

// ---------------------------------------------------------------------------------------------
// HTML (server side): Vue's SSR output, which escapes &, <, >, " and ' everywhere, so a tag
// never contains a raw '>' and text never contains a raw '<'.
// ---------------------------------------------------------------------------------------------

/** Attributes whose value a reader sees or hears. */
export const TRANSLATABLE_ATTRIBUTES: readonly string[] = Object.freeze([
  'title',
  'alt',
  'placeholder',
  'aria-label',
])

/** Elements whose content is code, data or another document — never prose to translate. */
const SKIP_ELEMENTS = new Set([
  'script',
  'style',
  'noscript',
  'textarea',
  'code',
  'pre',
  'kbd',
  'samp',
  'var',
  'svg',
  'math',
  'template',
])
/** Their content is raw text: the next '<' is not a tag until the matching close. */
const RAW_TEXT_ELEMENTS = new Set(['script', 'style', 'textarea', 'noscript'])

const VOID_ELEMENTS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
])

/** CSS-free check, shared with the browser: an element that opts out of translation. */
export function optsOut(attributes: Record<string, string>): boolean {
  if (attributes.translate === 'no') return true
  if ('data-notranslate' in attributes) return true
  return /(?:^|\s)notranslate(?:\s|$)/.test(attributes.class ?? '')
}

const ENTITY: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === '#') {
      const code =
        body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : Number(body.slice(1))
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    return ENTITY[body.toLowerCase()] ?? match
  })
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const ATTRIBUTE = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g

interface Piece {
  /** Position of the raw text (or attribute value) in the HTML string. */
  start: number
  end: number
  /** Decoded text as the DOM holds it. */
  text: string
  attribute: boolean
}

/** Every translatable text node and attribute value in an HTML fragment, in document order. */
export function scanHtml(html: string): Piece[] {
  const pieces: Piece[] = []
  // Open elements, each with whether it (or an ancestor) opts out of translation.
  const stack: Array<{ tag: string; skip: boolean }> = []
  const skipping = () => stack.length > 0 && stack[stack.length - 1]!.skip
  let index = 0
  while (index < html.length) {
    const lt = html.indexOf('<', index)
    const textEnd = lt === -1 ? html.length : lt
    if (textEnd > index && !skipping()) {
      const raw = html.slice(index, textEnd)
      if (/\S/.test(raw))
        pieces.push({ start: index, end: textEnd, text: decodeEntities(raw), attribute: false })
    }
    if (lt === -1) break
    if (html.startsWith('<!--', lt)) {
      const close = html.indexOf('-->', lt + 4)
      index = close === -1 ? html.length : close + 3
      continue
    }
    const gt = html.indexOf('>', lt)
    if (gt === -1) break
    const inner = html.slice(lt + 1, gt)
    if (inner.startsWith('/')) {
      const tag = inner.slice(1).trim().toLowerCase()
      const at = stack.map(entry => entry.tag).lastIndexOf(tag)
      if (at !== -1) stack.length = at
      index = gt + 1
      continue
    }
    if (inner.startsWith('!') || inner.startsWith('?')) {
      index = gt + 1
      continue
    }
    const nameMatch = /^([a-z][\w:-]*)/i.exec(inner)
    if (!nameMatch) {
      index = gt + 1
      continue
    }
    const tag = nameMatch[1]!.toLowerCase()
    const attributes: Record<string, string> = {}
    const valuePositions: Record<string, { start: number; end: number; raw: string }> = {}
    const attrSource = inner.slice(nameMatch[0].length)
    const attrOffset = lt + 1 + nameMatch[0].length
    ATTRIBUTE.lastIndex = 0
    for (let match = ATTRIBUTE.exec(attrSource); match; match = ATTRIBUTE.exec(attrSource)) {
      const name = match[1]!.toLowerCase()
      const raw = match[2] ?? match[3] ?? match[4] ?? ''
      attributes[name] = decodeEntities(raw)
      if (match[2] !== undefined || match[3] !== undefined) {
        const valueStart = attrOffset + match.index + match[0].length - raw.length - 1
        valuePositions[name] = { start: valueStart, end: valueStart + raw.length, raw }
      }
    }
    const skip = skipping() || SKIP_ELEMENTS.has(tag) || optsOut(attributes)
    if (!skip) {
      for (const name of TRANSLATABLE_ATTRIBUTES) {
        const position = valuePositions[name]
        if (position && /\S/.test(position.raw)) {
          pieces.push({
            start: position.start,
            end: position.end,
            text: attributes[name]!,
            attribute: true,
          })
        }
      }
    }
    const selfClosing = inner.endsWith('/')
    index = gt + 1
    if (VOID_ELEMENTS.has(tag) || selfClosing) continue
    if (RAW_TEXT_ELEMENTS.has(tag)) {
      const close = html.toLowerCase().indexOf(`</${tag}`, index)
      index = close === -1 ? html.length : close
      stack.push({ tag, skip: true })
      continue
    }
    stack.push({ tag, skip })
  }
  return pieces
}

/** The keys of every translatable segment in an HTML fragment (what the memory must hold). */
export function htmlSegments(html: string): SegmentKey[] {
  const seen = new Map<string, SegmentKey>()
  for (const piece of scanHtml(html)) {
    const normalized = normalizeText(piece.text)
    if (!isTranslatable(normalized)) continue
    const key = segmentKey(normalized)
    if (!seen.has(key.hash)) seen.set(key.hash, key)
  }
  return [...seen.values()]
}

export interface TranslatedHtml {
  html: string
  /** hash → stored translation, for every segment this page used (the browser needs them). */
  used: Record<string, string>
  /** Translatable characters on the page, and how many of them got a translation. */
  chars: number
  translatedChars: number
}

/** Replace every segment that has a translation; leading and trailing whitespace is kept. */
export function translateHtml(
  html: string,
  translations: ReadonlyMap<string, string>
): TranslatedHtml {
  const used: Record<string, string> = {}
  let out = ''
  let cursor = 0
  let chars = 0
  let translatedChars = 0
  for (const piece of scanHtml(html)) {
    const normalized = normalizeText(piece.text)
    if (!isTranslatable(normalized)) continue
    chars += normalized.length
    const key = segmentKey(normalized)
    const stored = translations.get(key.hash)
    if (stored === undefined) continue
    // Same rule as translateSegment: an invented "[link missing]" stays in Spanish.
    if (addsBrackets(stored, key.template)) continue
    const raw = fillTemplate(stored, key.numbers)
    if (raw === null) continue
    const filled = keepLeadingPunctuation(normalized, raw)
    used[key.hash] = stored
    translatedChars += normalized.length
    const lead = piece.attribute ? '' : (/^\s*/.exec(piece.text)?.[0] ?? '')
    const trail = piece.attribute ? '' : (/\s*$/.exec(piece.text)?.[0] ?? '')
    out += html.slice(cursor, piece.start) + escapeHtml(lead + filled + trail)
    cursor = piece.end
  }
  return { html: out + html.slice(cursor), used, chars, translatedChars }
}

// ---------------------------------------------------------------------------------------------
// What a translated page may claim: canonical, hreflang, sitemap. One rule for the server, the
// browser and the sitemap, so the three never disagree.
// ---------------------------------------------------------------------------------------------

/**
 * Whether a Spanish path is reserved by a row of docs/seo/experiments.json still inside its
 * 28-day window (`routes` comes from the job, Spanish or locale-prefixed, with the semantics of
 * `routeMatches` in classes/revenueplan/experiments.ts: `*` = prefix, trailing `/` = family,
 * anything else exact). A reserved page is translated but keeps its canonical and hreflang, so
 * the row measuring it is not contaminated.
 */
export function isEmbargoed(path: string, routes: readonly string[]): boolean {
  const matcher = embargoMatcher(routes)
  if (matcher.exact.has(path)) return true
  for (const prefix of matcher.prefixes) if (path.startsWith(prefix)) return true
  for (const family of matcher.families) if (path.startsWith(family)) return true
  return false
}

interface EmbargoMatcher {
  exact: Set<string>
  families: string[]
  prefixes: string[]
}

const embargoMatchers = new WeakMap<readonly string[], EmbargoMatcher>()

/**
 * `routes` compiled once per array. Normalizing every route on every call (a regex over 35
 * locale prefixes, 256 routes) cost 42 µs a call, and a sitemap asks once per URL and per
 * alternate: ~45 s a sitemap (measured 2026-11-06).
 */
function embargoMatcher(routes: readonly string[]): EmbargoMatcher {
  let matcher = embargoMatchers.get(routes)
  if (matcher) return matcher
  matcher = { exact: new Set(), families: [], prefixes: [] }
  for (const raw of routes) {
    const route = raw.trim().replace(LOCALE_PREFIX_RE, '') || '/'
    if (route.endsWith('*')) {
      matcher.prefixes.push(route.slice(0, -1))
    } else if (route.endsWith('/') && route.length > 1) {
      matcher.exact.add(route.slice(0, -1))
      matcher.families.push(route)
    } else {
      matcher.exact.add(route)
    }
  }
  embargoMatchers.set(routes, matcher)
  return matcher
}

export interface PageTranslationState {
  /** Locales with ≥ AUTO_TRANSLATE_THRESHOLD of the page's Spanish text translated. */
  translated: readonly string[]
  embargoed: boolean
}

/**
 * The non-Spanish locales whose URL of this page may be announced (hreflang, language menu,
 * sitemap): English and Portuguese everywhere, as before; an extra locale where the page is
 * one of `EXTRA_LOCALE_ROUTES` or is translated.
 */
export function announcedLocales(path: string, state: PageTranslationState): string[] {
  const out = ['en', 'pt']
  for (const code of EXTRA_LOCALE_CODES) {
    if (hasExtraLocales(path) || (!state.embargoed && state.translated.includes(code)))
      out.push(code)
  }
  return out
}

/**
 * The non-Spanish locales a page may name in its hreflang alternates: only URLs that are
 * canonical of themselves, which is what Google asks of an hreflang set ("non-canonical pages
 * should not be in any hreflang set") and what the sitemap already does
 * (server/utils/sitemapLocales.ts, `keepCanonicalLocales`).
 *
 * WHY (2026-11-15). Every page put /en and /pt in its hreflang set, and most of them are Spanish
 * prose whose /en and /pt pages canonicalise to Spanish: measured on 397 page families, 184 had a
 * Spanish body behind /en and /pt, canonical to Spanish, and still announced as the English and
 * Portuguese version. Two signals that contradict each other, and Google sometimes believed the
 * hreflang: `/en/convertir/200-reales-a-pesos-uruguayos` took 1.610 impressions in 28 days for
 * Spanish queries ("200 reales a pesos uruguayos") with 0 clicks, `/en/couriers-uruguay/usx-cargo`
 * 2.184 with 0. English and Portuguese stay where the page is localized (`isLocalizedRoute`),
 * machine-translated into a locale of `CANONICAL_TRANSLATION_LOCALES`, or written in vue-i18n with
 * its canonical still pending
 * (`hasPendingI18nCanonical`). A page reserved by the change log keeps what it had, so no open
 * measurement window sees its head change. The language menu still offers /en and /pt everywhere
 * (`announcedLocales`): the chrome is translated and a reader may want it.
 */
export function hreflangLocales(path: string, state: PageTranslationState): string[] {
  const out: string[] = []
  for (const code of ['en', 'pt']) {
    if (
      state.embargoed ||
      isLocalizedRoute(path) ||
      hasPendingI18nCanonical(path) ||
      isCanonicalTranslation(code, state)
    )
      out.push(code)
  }
  for (const code of EXTRA_LOCALE_CODES) {
    if (hasExtraLocales(path) || isCanonicalTranslation(code, state)) out.push(code)
  }
  return out
}

/**
 * Where the canonical of `/<locale><path>` points:
 * - `self` when the page is translated into a locale of `CANONICAL_TRANSLATION_LOCALES` (and not
 *   reserved);
 * - `spanish` for an extra locale on a page that has neither a translation nor vue-i18n copy —
 *   every page answers in every locale (compact routes), and a French URL around a Spanish body
 *   must not claim to be a page of its own;
 * - `keep` otherwise: whatever the page itself declared.
 */
export function canonicalTarget(
  locale: string,
  path: string,
  state: PageTranslationState
): 'self' | 'spanish' | 'keep' {
  if (locale === 'es') return 'keep'
  if (isCanonicalTranslation(locale, state)) return 'self'
  if (EXTRA_LOCALE_CODES.includes(locale) && !hasExtraLocales(path)) return 'spanish'
  // English and Portuguese of a page that exists only as Spanish prose: the Spanish URL, whatever
  // the page declared. Almost every such page already said so; the few that built a canonical of
  // their own around a Spanish body (/en/comparativas/bancos/…, measured 2026-11-15) claimed to be
  // an English page that is not one. Localized and pending-vue-i18n pages keep their own word, and
  // a reserved page keeps exactly what it had.
  if (
    !state.embargoed &&
    (locale === 'en' || locale === 'pt') &&
    !isLocalizedRoute(path) &&
    !hasPendingI18nCanonical(path)
  )
    return 'spanish'
  return 'keep'
}

/**
 * Whether `/<locale><path>` stays out of the index (`noindex, follow`): every translation whose
 * canonical is the Spanish page. Readers keep it, in the language menu and translated as before.
 *
 * WHY (2026-12-21). `CANONICAL_TRANSLATION_LOCALES` left the canonical of these URLs on the Spanish
 * page and their `robots` on `index, follow`. A canonical is a hint, and Google did not take it:
 * three weeks later the translations were ~9 % of the site's Uruguayan impressions (4–5 % before),
 * and for searches in Spanish it showed `/ca/dolar/montevideo` or `/vi/fecha-de-cobro-bps-uruguay`
 * where it used to show the Spanish page. Thousands of machine-translated copies of one page are
 * also what Google's spam policies call scaled content, and half the pages Googlebot rendered were
 * these. `noindex` is a directive, not a hint.
 *
 * Portuguese is never in it, translated or not: it is the one locale people click from abroad, and
 * a translation memory that does not answer reads as "not translated", which must not take its
 * pages out of the index. Data: docs/seo/data/analisis-2026-12-21/ (gitignored).
 */
export function isNoindexTranslation(
  locale: string,
  path: string,
  state: PageTranslationState
): boolean {
  if (CANONICAL_TRANSLATION_LOCALES.includes(locale)) return false
  return canonicalTarget(locale, path, state) === 'spanish'
}

/**
 * The head tags of a page that `isNoindexTranslation` keeps out of the index. The canonical goes
 * away with it: `noindex` next to a canonical to another URL says both "this is the same page as
 * that one" and "do not index it", and Google advises against sending the two together.
 * The `robots` tag always exists: nuxt.config sets one for the whole site.
 */
export function noindexTags<T extends { tag: string; props: Record<string, unknown> }>(
  tags: T[]
): T[] {
  for (const { tag, props } of tags) {
    if (tag === 'meta' && props.name === 'robots' && !/noindex/i.test(String(props.content))) {
      props.content = 'noindex, follow'
    }
  }
  return tags.filter(({ tag, props }) => !(tag === 'link' && props.rel === 'canonical'))
}

/**
 * Where a page request in an extra locale goes INSTEAD of being rendered: the Spanish URL, when
 * the page is not announced in that locale (`canonicalTarget` would point there anyway). Null
 * means "render it".
 *
 * Every page answers in all 39 locales, and crawlers that do not stop at a canonical rendered
 * them all: 21.850 French, Japanese… car adverts in one day of log (2026-11-06), each a full SSR
 * of a noindex page with a Spanish body. A redirect costs nothing to serve. Visitors are not
 * affected: inside the site they move by client navigation, which never asks the server for
 * the page, and the language menu only offers the locales a page is announced in.
 * English and Portuguese keep answering: they always did, with their own chrome.
 */
export function untranslatedRedirect(
  locale: string,
  path: string,
  state: PageTranslationState
): string | null {
  if (!EXTRA_LOCALE_CODES.includes(locale)) return null
  // Translated but reserved by the change log: rendered, translated, with the canonical to the
  // Spanish page (`canonicalTarget`) and out of hreflang and sitemap until the window closes.
  if (state.translated.includes(locale)) return null
  return canonicalTarget(locale, path, state) === 'spanish' ? path : null
}

const EXTRA_OG_IMAGE = new RegExp(`/__og-image__/image/(?:${EXTRA_LOCALE_CODES.join('|')})(?=/)`)

/**
 * The share image of a page in an extra locale is the Spanish one: nuxt-og-image renders the
 * page's own props, which are Spanish, so `/__og-image__/image/de/x/og.png` came out byte for
 * byte the same as `/__og-image__/image/x/og.png` — and crawlers asked for all 36 copies, each a
 * fresh PNG render (~12 % of a worker's CPU on 2026-11-06). English and Portuguese keep their own.
 */
export function spanishOgImage(url: string): string {
  return url.replace(EXTRA_OG_IMAGE, '/__og-image__/image')
}
