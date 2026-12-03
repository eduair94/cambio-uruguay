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

export async function usePublicCatalogue(page: Page) {
  await page.route(
    /\/api\/(?:rentals|property-sales|property-opportunities)(?:[/?]|$)/,
    async route => {
      const request = route.request()
      const source = new URL(request.url())
      if (request.method() !== 'GET' || source.origin === catalogueOrigin) return route.fallback()
      // A read still in flight when the test ends (a map tile of results, a prefetch) rejects with
      // "Test ended"; that is not a failure of the page. A catalogue that is really unreachable
      // still shows up: the page renders its error state and the spec's own assertions go red.
      try {
        const response = await route.fetch({
          url: new URL(source.pathname + source.search, catalogueOrigin).toString(),
          headers: { ...request.headers(), 'user-agent': catalogueUserAgent },
        })
        await route.fulfill({ response })
      } catch {
        await route.abort().catch(() => {})
      }
    }
  )
}

/**
 * The first result card of a directory read through `usePublicCatalogue`, clicking the page's own
 * retry button while the read keeps failing.
 *
 * The catalogue is production, and production has bad minutes: on 2026-12-03 the site's own
 * nginx log shows reads from 10:02 to 10:08 UTC left unanswered (499) or refused (503) — rentals,
 * cars, consent-region, not only this suite — and the same around 10:02 on 30/11 and 01/12. That is
 * when the 09:40 UTC nightly reaches these specs. The page waited its
 * 15 s, showed "No pudimos cargar…" with its retry button, and the specs failed on both attempts
 * while every PR run of the same day passed. A visitor in that state presses the button; so does
 * this, for up to two minutes. A catalogue that stays down longer still fails the spec, and a page
 * that never renders the error state never gets a click.
 */
export async function expectCatalogueResults(page: Page, cardSelector: string) {
  const card = page.locator(cardSelector).first()
  const retry = page.getByRole('button', { name: /^(?:Volver a intentar|Reintentar)$/ })
  await expect(async () => {
    if (!(await card.isVisible()) && (await retry.count()))
      await retry.first().click({ timeout: 2_000 })
    await expect(card).toBeVisible({ timeout: 20_000 })
  }).toPass({ timeout: 120_000 })
}
