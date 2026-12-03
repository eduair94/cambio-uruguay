import { expect, type Page } from '@playwright/test'

/**
 * The property directories read their catalogue from the app's own `/api` routes, which are backed
 * by the app's MongoDB. CI has no database, so a local server answers those reads with an error
 * and the page shows "Volver a intentar" instead of cards — eight specs that need a REAL result set
 * (not fixtures) went red on every run for that reason alone.
 *
 * Those specs read the public catalogue instead: same endpoints, same payload, served by
 * production. Only GET reads are forwarded; anything that writes stays on the server under test.
 * The initial SSR read cannot be intercepted, so a spec that uses this must load its results with
 * a client-side action (a sort change, a filter) — which is what these specs already do.
 */
const catalogueOrigin = process.env.E2E_CATALOGUE_ORIGIN || 'https://cambio-uruguay.com'

/**
 * Since 2026-09-22 a Cloudflare WAF rule answers any `HeadlessChrome` user agent with a managed
 * challenge (a crawler sent 55 % of the zone's traffic under that UA). Playwright's own forwarded
 * reads carried it, got a 403, and every spec on this helper rendered "Volver a intentar" from the
 * 2026-09-23 run on. The suite says who it is instead of passing as a browser.
 */
const catalogueUserAgent =
  'cambio-uruguay-e2e/1.0 (+https://github.com/eduair94/cambio-uruguay; playwright public catalogue)'

/**
 * The forwarded read's own budget. Without one, `route.fetch` inherits the context's 15 s action
 * timeout (playwright.config.ts) — not anything the page sets: the directories call `$fetch` with
 * no timeout and would wait. On the 2026-12-03 nightly every forwarded read (`/api/rentals`,
 * `/service-filters`, `/videos`) died at exactly 15.0 s with no status, and the 499s in the site's
 * nginx log were this forwarder hanging up on a production that was slow, not refusing.
 */
const catalogueReadTimeout = 45_000

/** A directory's list read: the request whose answer becomes the result cards. */
type CatalogueRead = { url: URL; settled: boolean; ok: boolean }
const listReads = new WeakMap<Page, CatalogueRead[]>()
const listPath = /^\/api\/(?:rentals|property-sales|property-opportunities)$/

export async function usePublicCatalogue(page: Page) {
  const reads: CatalogueRead[] = []
  listReads.set(page, reads)
  await page.route(
    /\/api\/(?:rentals|property-sales|property-opportunities)(?:[/?]|$)/,
    async route => {
      const request = route.request()
      const source = new URL(request.url())
      if (request.method() !== 'GET' || source.origin === catalogueOrigin) return route.fallback()
      // The barrio counts (`parts=facets`) share the path but never draw a card.
      const read: CatalogueRead | undefined =
        listPath.test(source.pathname) && source.searchParams.get('parts') !== 'facets'
          ? { url: source, settled: false, ok: false }
          : undefined
      if (read) reads.push(read)
      // A read still in flight when the test ends (a map tile of results, a prefetch) rejects with
      // "Test ended"; that is not a failure of the page. A catalogue that is really unreachable
      // still shows up: the page renders its error state and the spec's own assertions go red.
      try {
        const response = await route.fetch({
          url: new URL(source.pathname + source.search, catalogueOrigin).toString(),
          headers: { ...request.headers(), 'user-agent': catalogueUserAgent },
          timeout: catalogueReadTimeout,
          maxRetries: 2,
        })
        if (read) read.ok = response.ok()
        await route.fulfill({ response })
      } catch {
        if (read) read.ok = false
        await route.abort().catch(() => {})
      } finally {
        if (read) read.settled = true
      }
    }
  )
}

/** How long after its first read a directory may still start a new one by its retry button. */
const retryWindow = 90_000

/**
 * The first result card of a directory read through `usePublicCatalogue`, after the client action
 * the spec just made (a sort change). Production is the catalogue, and it has slow minutes: the
 * forwarder gives each read 45 s, and only a read that SETTLED and FAILED (an error status, a
 * timeout, a dropped connection) makes this press the page's own retry button, as a visitor would.
 *
 * It never presses while a read is in flight. In CI the error state is on the page from the start
 * — there is no Mongo, so the SSR read fails and the page renders "Volver a intentar" — and Nuxt's
 * `useAsyncData` keeps `error` set while a new read is pending and aborts that read when `refresh()`
 * runs again (dedupe `cancel`). Pressing whenever the button is there therefore cancelled the very
 * read under test, and turned a production that answers in 25 s into one that never answers.
 *
 * It also asserts that the action started a list read carrying the new `sort`: the retry button
 * refetches the current params by itself, so without that check a sort change that no longer
 * triggers a read would be rescued by the first press and the spec would stay green.
 */
export async function expectCatalogueResults(page: Page, cardSelector: string) {
  const reads = listReads.get(page)
  if (!reads) throw new Error('expectCatalogueResults needs usePublicCatalogue(page) first')
  const card = page.locator(cardSelector).first()
  const retry = page.getByRole('button', { name: /^(?:Volver a intentar|Reintentar)$/ })

  await expect
    .poll(() => reads.some(read => read.url.searchParams.get('sort')), {
      message: 'the sort change should start a catalogue read with its `sort`',
    })
    .toBe(true)
  const deadline = Date.now() + retryWindow
  for (;;) {
    await expect
      .poll(() => reads.every(read => read.settled), {
        message: 'every forwarded catalogue read should settle',
        timeout: catalogueReadTimeout + 10_000,
      })
      .toBe(true)
    if (reads.at(-1)?.ok) {
      await expect(card).toBeVisible()
      return
    }
    if (Date.now() > deadline) {
      throw new Error(
        `the public catalogue kept failing for ${retryWindow / 1000} s: ${reads.at(-1)?.url.pathname}`
      )
    }
    // A refusal answers fast; do not turn a bad minute into a burst of reads.
    await page.waitForTimeout(5_000)
    const started = reads.length
    await retry.first().click()
    await expect
      .poll(() => reads.length, { message: 'the retry button should start a new catalogue read' })
      .toBeGreaterThan(started)
  }
}
