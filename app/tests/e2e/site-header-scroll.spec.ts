import { expect, test, type Page } from '@playwright/test'
import { waitForHydration } from './support/hydration'
import { expectCatalogueResults, usePublicCatalogue } from './support/publicCatalogue'
import { siteBarsSettled } from './support/siteBars'

test.use({ serviceWorkers: 'block' })
test.setTimeout(150_000)

// On a phone the site bar gets out of the way while scrolling down and comes back on the way up
// (composables/useSiteHeader.ts); the filters bar of a directory takes its place without a gap.
// The rule itself is covered by tests/unit/siteHeader.test.ts; this is the real layout.

const HEADER = 'header.app-bar'
const FILTERS = '[data-testid="rental-mobile-toolbar"]'

const bottomOf = (page: Page, selector: string) =>
  page.locator(selector).evaluate(el => Math.round(el.getBoundingClientRect().bottom))
const topOf = (page: Page, selector: string) =>
  page.locator(selector).evaluate(el => Math.round(el.getBoundingClientRect().top))

/** Wheel steps shorter than a screen: a bigger one is a jump, and a jump leaves the bar alone. */
async function scrollBy(page: Page, distance: number) {
  const step = Math.sign(distance) * 200
  for (let done = 0; Math.abs(done) < Math.abs(distance); done += step) {
    await page.mouse.wheel(0, step)
    await page.waitForTimeout(40)
  }
}

async function open(page: Page, path: string, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.goto(path)
  await waitForHydration(page)
  await page.mouse.move(width / 2, height / 2)
}

/** The list with real cards: the filters bar sticks only while its list is on screen, and CI has no
 *  database, so without this the page is an error state a few hundred pixels tall. */
async function openListings(page: Page) {
  await usePublicCatalogue(page)
  await open(page, '/alquileres-uruguay', 390, 700)
  await page
    .locator('.v-select')
    .filter({ has: page.getByLabel('Ordenar', { exact: true }) })
    .locator('.v-field__input')
    .click()
  await page.getByRole('option', { name: 'Menor alquiler', exact: true }).click()
  await expectCatalogueResults(page, '.rental-card')
  await expect(page.locator(FILTERS)).toBeVisible()
  await page.mouse.move(195, 350)
}

test('phone: the site bar hides going down, the filters take its place, and it returns going up', async ({
  page,
}) => {
  await openListings(page)
  // Choosing the order scrolled the page: start from the top, where the bar always shows.
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(() => topOf(page, HEADER)).toBe(0)

  await scrollBy(page, 1600)
  await expect.poll(() => bottomOf(page, HEADER)).toBeLessThanOrEqual(0)
  await expect.poll(() => topOf(page, FILTERS)).toBe(0)
  await page.screenshot({ path: test.info().outputPath('bajando.png') })

  await scrollBy(page, -200)
  await expect.poll(() => topOf(page, HEADER)).toBe(0)
  await expect.poll(() => topOf(page, FILTERS)).toBe(64)
  await page.screenshot({ path: test.info().outputPath('subiendo.png') })
})

test('phone: opening and closing the filters leaves the bars where they were', async ({ page }) => {
  await openListings(page)
  await scrollBy(page, 1600)
  await expect.poll(() => topOf(page, FILTERS)).toBe(0)
  await siteBarsSettled(page)

  await page.getByTestId('rental-mobile-filters-trigger').click()
  await page.getByTestId('rental-filters-cancel').click()
  await expect(page.getByTestId('rental-filters-cancel')).toBeHidden()
  await expect.poll(() => topOf(page, FILTERS)).toBe(0)
  expect(await bottomOf(page, HEADER)).toBeLessThanOrEqual(0)
})

test('phone: the keyboard reaching the hidden bar brings it back', async ({ page }) => {
  await open(page, '/alquileres-uruguay', 390, 700)
  await scrollBy(page, 1000)
  await expect.poll(() => bottomOf(page, HEADER)).toBeLessThanOrEqual(0)
  await page.locator(`${HEADER} .v-app-bar-nav-icon`).focus()
  await expect.poll(() => topOf(page, HEADER)).toBe(0)
})

test('desktop: the site bar never hides', async ({ page }) => {
  await open(page, '/alquileres-uruguay', 1280, 800)
  await scrollBy(page, 1600)
  await page.waitForTimeout(400)
  expect(await topOf(page, HEADER)).toBe(0)
})
