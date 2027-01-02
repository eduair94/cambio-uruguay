// What scripts/i18n/autotranslate-job.mjs translates, and what it must leave alone. PURE, so the
// unit tests read the same rules the job runs (tests/unit/autoTranslateJob.test.ts).

/**
 * Which Spanish pages get translated, in which order (lower first). The editorial site first; then
 * the archives whose text, once published, does not change (blog, newsletter); then the
 * directories whose pages are mostly data (discounts, stores, prices), and last the catalogues
 * whose text is listings that come and go. `null` = never: a rental listing's description is
 * the advertiser's text and is gone in days (and those pages live in their own sitemap anyway).
 */
export const FAMILIES = [
  [/^\/guias(?:\/|$)/, 1],
  [
    /^\/(?:glosario|herramientas|temas|importar|convertir|cotizacion|dolar|frontera|couriers-uruguay|tarjetas-de-credito-uruguay|tarjetas-de-debito-uruguay|mutualista|indicadores|videos-de-economia-uruguay|casas-de-cambio)(?:\/|$)/,
    2,
  ],
  [/^\/(?:comparativas|sucursales|historico|casa|sucursal|alquiler)(?:\/|$)/, 4],
  [/^\/(?:actualidad|blog|newsletter|videos)\//, 5],
  [/^\/(?:descuentos-con-tarjeta-uruguay|tiendas-online-uruguay|precio)\//, 6],
  [
    /^\/(?:autos-usados-uruguay|motos-usadas-uruguay|celulares-uruguay|sillas-escritorio-uruguay|equipar-casa-uruguay|monopatines-electricos-uruguay|bicicletas-electricas-uruguay|venta-viviendas-uruguay|terrenos-en-venta-uruguay|inmobiliarias-uruguay)\//,
    7,
  ],
  [/^\/alquileres\//, null],
]

/** The last tier of pages written by hand (top-level pages, guides, tools); the rest are listings. */
const LAST_EDITORIAL_TIER = 2

/** Priority tier of a Spanish path; null when the job does not translate it (yet). */
export function familyOf(path) {
  for (const [pattern, tier] of FAMILIES) if (pattern.test(path)) return tier
  // A top-level page: the editorial core of the site.
  return path.split('/').length <= 2 ? 0 : 3
}

/**
 * The source files whose text the interface prints, and the priority of that text: what a page
 * shows after a click (components, layouts, pages) after the editorial pages and before the
 * directories, since a page without its text is not served in the language at all; the long copy
 * of utils/ and contenido/ after every page, since most of it is already read from them. `null` = not Spanish copy.
 */
export function interfaceTier(file) {
  if (/(?:^|\/)(?:[^/]*(?:En|Pt)|linkedinPosts|tweet[^/]*|social[^/]*)\.ts$/.test(file)) return null
  if (/^(?:components|layouts|pages)\/.*\.vue$/.test(file)) return 3.5
  if (/^(?:composables|utils)\/.*\.ts$/.test(file)) return 8
  if (/^contenido\/.*\.(?:ts|json)$/.test(file)) return 8
  return null
}

/** The rows of `git ls-files -s`: path → content hash, for the files `interfaceTier` accepts. */
export function interfaceFiles(listing) {
  const files = new Map()
  for (const line of listing.split('\n')) {
    const match = /^\d+ ([0-9a-f]+) \d\t(.+)$/.exec(line)
    if (match && interfaceTier(match[2]) !== null) files.set(match[2], match[1])
  }
  return files
}

const XML_ENTITIES = { amp: '&', apos: "'", quot: '"', lt: '<', gt: '>' }

/** The paths a sitemap declares, without a trailing slash. A `<loc>` is XML: `&apos;` is a quote. */
export function sitemapLocPaths(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map(match => {
      try {
        const url = match[1]
          .trim()
          .replace(/&(amp|apos|quot|lt|gt);/g, (_, name) => XML_ENTITIES[name])
        return new URL(url).pathname.replace(/(.)\/+$/, '$1')
      } catch {
        return null
      }
    })
    .filter(Boolean)
}

/** How long a page the job could not read, and never had read, waits before it is asked again. */
const UNREAD_WAIT_MS = { gone: 24 * 3_600_000, failed: 3_600_000 }

/**
 * The pages left out of the next runs, `path → until`. A page that was never read heads the queue,
 * so one that answers 404 (or an error) headed EVERY run: 19 dead sitemap entries took 19 of the 50
 * readings of each one (2026-12-29).
 *
 * @param {Map<string, number>} waiting what the previous runs left
 * @param {{ gone: string[], failed: string[] }} unread the pages of this run with nothing to keep
 * @param {number} now
 * @returns {Map<string, number>} the ones still waiting, with this run's added
 */
export function nextWaiting(waiting, unread, now) {
  const next = new Map([...waiting].filter(([, until]) => until > now))
  for (const path of unread.gone) next.set(path, now + UNREAD_WAIT_MS.gone)
  for (const path of unread.failed) next.set(path, now + UNREAD_WAIT_MS.failed)
  return next
}

/**
 * What to do with the pages of a run that answered 404. One that was never read waits. One already
 * read is dropped and asked again on the next run, as a page nobody read: a passing 404 costs it
 * ten minutes without its languages, not a day. When NO page of the run could be read the fault is
 * not theirs (the segments route answers 404 to a wrong token), so what is known stays and only
 * loses its turn.
 *
 * @param {string[]} gone
 * @param {(path: string) => boolean} isKnown
 * @param {number} crawled the pages of the run that were read
 * @returns {{ wait: string[], drop: string[], keep: string[] }}
 */
export function goneActions(gone, isKnown, crawled) {
  const read = gone.filter(isKnown)
  return {
    wait: gone.filter(path => !isKnown(path)),
    drop: crawled ? read : [],
    keep: crawled ? [] : read,
  }
}

const lastTried = page =>
  Math.max(new Date(page?.at ?? 0).getTime(), new Date(page?.failedAt ?? 0).getTime())

/**
 * Which Spanish pages the job reads next. Never read first; then the ones a visitor found with text
 * the memory has never seen (`wanted`, server/utils/autoTranslateStore.ts `requestReread`); then
 * the ones read before `stale`. New pages go by family, the ones that can be announced now first.
 * A second reading goes to the editorial families, and inside them and inside the rest to the page
 * read longest ago: the directories ask again every few hours, and with a fixed order the pages at
 * its end never had a turn (3,762 waiting for 48 readings a run on 2026-12-27; the ones reserved by
 * the change log, 763 of them, for nine days).
 *
 * @param {string[]} paths the Spanish sitemap
 * @param {Map<string, { at?: Date | string, wanted?: boolean, failedAt?: Date | string }>} known the
 *   pages already read; one that failed waits its turn again instead of heading every run
 */
export function crawlOrder(paths, known, { stale, isReserved }) {
  const turn = path => {
    const page = known.get(path)
    if (!page) return 0
    if (page.wanted) return 1
    return new Date(page.at).getTime() < stale ? 2 : null
  }
  return paths
    .map((path, order) => ({
      path,
      order,
      tier: familyOf(path),
      turn: turn(path),
      reserved: isReserved(path) ? 1 : 0,
      directory: familyOf(path) > LAST_EDITORIAL_TIER ? 1 : 0,
      tried: lastTried(known.get(path)),
    }))
    .filter(entry => entry.tier !== null && entry.turn !== null)
    .sort((a, b) => {
      if (a.turn !== b.turn) return a.turn - b.turn
      if (a.turn === 0) return a.reserved - b.reserved || a.tier - b.tier || a.order - b.order
      return a.directory - b.directory || a.tried - b.tried || a.order - b.order
    })
}

/**
 * The routes of change-log rows still inside their 28-day window (docs/seo/experiments.json):
 * those pages are rendered exactly as before. Two exceptions, both about the rollout itself
 * rather than a page: the language rows (`idiomas-traducidos-por-maquina*`,
 * `traduccion-por-maquina*`), and any locale-wide route like `/fr/*`, which would otherwise
 * reserve the whole site.
 */
export function embargoRoutes(experiments, today = new Date()) {
  const since = new Date(today.getTime() - 28 * 86_400_000).toISOString().slice(0, 10)
  const routes = new Set()
  for (const row of experiments ?? []) {
    if (!row?.shippedOn || row.shippedOn < since) continue
    if (/^(?:idiomas-traducidos-por-maquina|traduccion-por-maquina)/.test(String(row.id))) continue
    for (const route of row.routes ?? []) {
      if (/^\/[a-z]{2}\/\*$/.test(route)) continue
      routes.add(route)
    }
  }
  return [...routes]
}

/**
 * A number for each segment hash, in order of appearance. The memory holds ten million
 * `<locale>|<hash>` ids and the pages repeat 222,579 hashes 2.4 million times: as strings they took
 * 2.2 GB of a server short of memory every ten minutes (2026-12-30). With numbers, a page keeps
 * `[number, length]` pairs and what a locale has is one byte per segment (`marked`).
 */
export function segmentNumbers() {
  const numbers = new Map()
  const hashes = []
  return {
    hashes,
    /** `segs` as stored, `[hash, length]`, with the number in place of the hash. */
    compact: segs =>
      (segs ?? []).map(([hash, length]) => {
        let number = numbers.get(hash)
        if (number === undefined) {
          number = hashes.push(hash) - 1
          numbers.set(hash, number)
        }
        return [number, length]
      }),
    /**
     * One byte per segment, 1 for those `rows` name. Read row by row, never as a whole array; the
     * ids of segments no page has any more are left out, since nothing asks for them.
     *
     * @param {AsyncIterable<{ _id: string }>} rows `<locale>|<hash>` documents of one locale
     * @param {(row: any) => boolean} [accept]
     * @returns {Promise<Uint8Array>} indexed by segment number
     */
    async marked(rows, accept = () => true) {
      const marks = new Uint8Array(hashes.length)
      for await (const row of rows) {
        const number = numbers.get(row._id.slice(row._id.indexOf('|') + 1))
        if (number !== undefined && accept(row)) marks[number] = 1
      }
      return marks
    },
  }
}

/** Suffix of a group key whose pages are served translated only in `FIRST_LOCALES`. */
const CORE_ONLY = ':core'

/** Whether a group (from `translationGroups`) is translated only into `FIRST_LOCALES`. */
export function isCoreOnlyGroup(group) {
  return group.key.endsWith(CORE_ONLY)
}

/**
 * The job's translation order: one group per family (reserved pages after every family, since
 * they cannot be announced before their window closes), each with the hashes it is the first to
 * need: a hash shared by several families goes to the one that is translated first.
 *
 * Pages that are served translated only in English and Portuguese (`isCoreOnly`, from
 * utils/autoTranslate.ts `isCoreLocalesOnly`) form groups of their own and are read after every
 * other page: a template segment they share with a page served in all 38 locales stays in that
 * page's group, so it is still translated everywhere and that page keeps its coverage.
 *
 * @param {Array<{ _id: string, tier?: number, segs?: Array<[string | number, number]> }>} pages with
 *   the hash of each segment, or its number (`segmentNumbers`)
 * @param {(path: string) => boolean} isReserved
 * @param {(path: string) => boolean} [isCoreOnly]
 * @returns {Array<{ key: string, hashes: Array<string | number> }>} groups in translation order
 */
export function translationGroups(pages, isReserved, isCoreOnly = () => false) {
  const groups = new Map()
  const seen = new Set()
  const turn = page => [isCoreOnly(page._id), isReserved(page._id), page.tier ?? 9].map(Number)
  const ordered = pages
    .map(page => ({ page, turn: turn(page) }))
    .sort((a, b) => a.turn[0] - b.turn[0] || a.turn[1] - b.turn[1] || a.turn[2] - b.turn[2])
    .map(({ page }) => page)
  for (const page of ordered) {
    const key = `${isReserved(page._id) ? 1 : 0}:${page.tier ?? 9}${isCoreOnly(page._id) ? CORE_ONLY : ''}`
    if (!groups.has(key)) groups.set(key, [])
    const hashes = groups.get(key)
    for (const [hash] of page.segs ?? []) {
      if (seen.has(hash)) continue
      seen.add(hash)
      hashes.push(hash)
    }
  }
  return [...groups]
    .map(([key, hashes]) => ({ key, hashes }))
    .sort((a, b) => {
      const [reservedA, tierA] = a.key.split(':').map(Number)
      const [reservedB, tierB] = b.key.split(':').map(Number)
      return (
        reservedA - reservedB ||
        tierA - tierB ||
        Number(isCoreOnlyGroup(a)) - Number(isCoreOnlyGroup(b))
      )
    })
}

/**
 * How many times a segment may come back invalid before the job stops asking for it. Once: every
 * attempt already tries three token styles on the example and on the template, and what fails is
 * the content, not luck ("Destinatario menor de edad" → "Recipient under the age of 18" invents a
 * figure; "te jubilás a los" → "retire at age 10" too). A refusal is not a failure.
 */
export const FAILURE_LIMIT = 1

/**
 * Whether a remembered failure (`autotranslationfailures`, `{ n, at }`) is skipped. It is retried
 * once its last failure is older than `retryAfter` (a timestamp): the checks or the service may
 * have changed since.
 */
export function giveUp(row, retryAfter) {
  return (row?.n ?? 0) >= FAILURE_LIMIT && new Date(row.at).getTime() > retryAfter
}

/** Locales that go through every family before the others start one: most of the traffic. */
export const FIRST_LOCALES = ['en', 'pt']

/**
 * The (group, locale) pairs in the order the job translates them: English and Portuguese
 * through every family first (a blog post in English is worth more than a 39th language of the
 * same editorial page), then family by family, every other locale in turn.
 *
 * @param {Array<{ key: string, hashes: Array<string | number> }>} groups as translationGroups returns them
 * @param {string[]} locales in priority order
 * @returns {Array<{ group: { key: string, hashes: Array<string | number> }, locale: string }>} the pairs
 */
export function translationOrder(groups, locales) {
  const first = locales.filter(locale => FIRST_LOCALES.includes(locale))
  const rest = locales.filter(locale => !FIRST_LOCALES.includes(locale))
  return [
    ...first.flatMap(locale => groups.map(group => ({ group, locale }))),
    ...groups.flatMap(group =>
      isCoreOnlyGroup(group) ? [] : rest.map(locale => ({ group, locale }))
    ),
  ]
}
