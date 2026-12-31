import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parsePendingStep } from '../../composables/useAdFreeOffer'
import { viewerLoadsAdsense, viewerShowsAds } from '../../utils/adFree'

const source = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')

describe('who sees ads', () => {
  it('loads the AdSense script only once the viewer is known to see ads', () => {
    expect(viewerLoadsAdsense('ads')).toBe(true)
    // Unknown is the SSR / hydration state and the few seconds a signed-in visitor waits for the
    // server: the loader waits too, so a donor never gets an auto ad placed before the answer.
    expect(viewerLoadsAdsense('unknown')).toBe(false)
    expect(viewerLoadsAdsense('free')).toBe(false)
  })

  it('keeps manual units and the sponsored row for everyone but a confirmed donor', () => {
    // Unknown keeps them: removing them while the server answers would shift every page for every
    // visitor; only the donor pays that one shift.
    expect(viewerShowsAds('unknown')).toBe(true)
    expect(viewerShowsAds('ads')).toBe(true)
    expect(viewerShowsAds('free')).toBe(false)
  })

  it('is wired into the loader, the manual units and the sponsored row', () => {
    expect(source('app.vue')).toMatch(/viewerLoadsAdsense\(/)
    expect(source('composables/useAds.ts')).toMatch(/viewerShowsAds\(/)
    expect(source('composables/useSponsorships.ts')).toMatch(/viewerShowsAds\(/)
  })

  it('also hides the sponsored row and the home banner labelled as advertising', () => {
    expect(source('components/SponsoredCasaRow.vue')).toMatch(/canRender\('home-after-rates'\)/)
    expect(source('pages/index.vue')).toMatch(
      /<ConLaTuyaBanner v-if="viewerShowsAds\(adFreeViewer\)"/
    )
  })

  it('puts the offer AFTER the closing ad, so closing it never moves the ad under the pointer', () => {
    const layout = source('layouts/default.vue')
    const ad = layout.indexOf('placement="content-end"')
    const nudge = layout.indexOf('<LazyAdFreeNudge')
    expect(ad).toBeGreaterThan(-1)
    expect(nudge).toBeGreaterThan(ad)
  })

  it('offers «Quitar anuncios» in the ad label, outside the ad itself', () => {
    // AdSense forbids covering an ad or adding controls that look like the ad's own (a close
    // cross that opens a payment is a deceptive implementation): the link lives in the site's
    // label row above the unit, never on or inside the <ins> Google fills.
    const slot = source('components/AdSlot.vue')
    const label = slot.indexOf('class="cu-ad__label"')
    const link = slot.indexOf('<AdFreeLink placement="ad-label"')
    // The element, not a comment that names it (`<ins>`).
    const ins = slot.search(/<ins\s/)
    expect(label).toBeGreaterThan(-1)
    expect(link).toBeGreaterThan(label)
    expect(link).toBeLessThan(ins)
    expect(slot).not.toMatch(/mdi-close|aria-label="Cerrar/)
  })

  // 2026-11-28: on a phone the home showed an ad and no way out of it. The manual unit carries the
  // link on its label, but most of what a phone shows is Auto Ads, placed by Google where nothing of
  // ours can sit next to them. The fixed app bar carries the button on every page with ads.
  it('puts «Quitar anuncios» in the app bar on every page that may carry ads', () => {
    const layout = source('layouts/default.vue')
    const bar = layout.slice(layout.indexOf('<VAppBar'), layout.indexOf('</VAppBar>'))
    expect(bar).toMatch(/<AdFreeHeaderButton \/>/)
    const button = source('components/AdFreeHeaderButton.vue')
    // The loader's own route gate, and `unknown` keeps it: rendered on the server, never popping in.
    expect(button).toMatch(/offered && scriptAllowed\.value && viewerShowsAds\(viewer\.value\)/)
    expect(button).not.toMatch(/ClientOnly|viewerLoadsAdsense/)
  })

  // 2026-12-09: the sign-in popup used to come BEFORE the offer, and almost nobody got past it.
  // The offer opens straight away; the sign-in comes after the payment (`signInThen`).
  it('takes a signed-out reader straight to the offer, and signs in only after paying', () => {
    const offer = source('composables/useAdFreeOffer.ts')
    const start = offer.slice(
      offer.indexOf('function start('),
      offer.indexOf('function signInThen(')
    )
    expect(start).toMatch(/router\.push\(offerUrl\(plan\)\)/)
    expect(start).not.toMatch(/openDialog|isLoggedIn/)
    expect(offer).toMatch(/router\.push\(to\)/)
    for (const file of [
      'components/AdFreeHeaderButton.vue',
      'components/AdFreeLink.vue',
      'components/AdFreeNudge.vue',
    ]) {
      const sfc = source(file)
      expect(sfc, file).toMatch(/useAdFreeOffer\(\)/)
      // The router's own click handler would navigate before the sign-in step could cancel it.
      expect(sfc.slice(0, sfc.indexOf('</template>')), file).not.toMatch(/<NuxtLink|:to="/)
    }
  })

  it('says why it asks, and offers no guest account on the way to activating a donation', () => {
    const dialog = source('components/AuthDialog.vue')
    expect(dialog).toMatch(/store\.dialogReason === 'ad-free'/)
    expect(dialog).toMatch(/engagementAccount\.signInAdFree/)
    const guest = dialog.indexOf('signInAsGuest')
    expect(dialog.lastIndexOf('<template v-if="!store.dialogReason">', guest)).toBeGreaterThan(-1)
    // The offer and the payment need no account; the sign-in comes after, to activate it.
    const offer = source('composables/useAdFreeOffer.ts')
    expect(offer).toMatch(/signInToReach\(store, router, path, 'ad-free'\)/)
    expect(offer).toMatch(/store\.openDialog\(reason\)/)
    expect(source('pages/cuenta/sin-publicidad.vue')).toMatch(/signInThen\(/)
  })

  it('resumes the step after a sign-in that left the page, only inside the site and for a while', () => {
    const now = 1_000_000_000
    const raw = (path: unknown, at: unknown) => JSON.stringify({ path, at })
    expect(parsePendingStep(raw('/cuenta/sin-publicidad', now - 60_000), now)).toBe(
      '/cuenta/sin-publicidad'
    )
    expect(parsePendingStep(raw('/en/cuenta/sin-publicidad', now), now)).toBe(
      '/en/cuenta/sin-publicidad'
    )
    expect(parsePendingStep(raw('/cuenta/sin-publicidad', now - 16 * 60_000), now)).toBeNull()
    expect(parsePendingStep(raw('/cuenta/sin-publicidad', now + 60_000), now)).toBeNull()
    expect(parsePendingStep(raw('//evil.example/x', now), now)).toBeNull()
    expect(parsePendingStep(raw('https://evil.example/x', now), now)).toBeNull()
    expect(parsePendingStep(raw(42, now), now)).toBeNull()
    expect(parsePendingStep('not json', now)).toBeNull()
    expect(parsePendingStep(null, now)).toBeNull()
    expect(source('plugins/ad-free.client.ts')).toMatch(/resumeAdFreeAfterSignIn\(store, router\)/)
  })
})
