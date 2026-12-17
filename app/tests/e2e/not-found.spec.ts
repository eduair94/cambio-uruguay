import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// The 404 inside the site's layout and /buscar's head (2026-12-17): both search without a reload,
// the head no longer spends 272 px on 136 px of content, and the 404 offers the pages that match
// the dead URL's words. With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) both are
// captured in both themes at a phone and a desktop width.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const OUT = join('test-results', 'not-found')
const DEAD = '/alquileres-en-pocitos-viejo-2'

test.setTimeout(180_000)
test.use({ serviceWorkers: 'block', locale: 'es-UY' })

async function ready(page: Page) {
  await page.waitForFunction(
    () => {
      const root = document.getElementById('__nuxt') as HTMLElement & {
        __vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
      }
      return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
    },
    undefined,
    { timeout: 180_000 }
  )
}

/** A flag on `window` survives a client-side navigation and dies with a reload. */
const markDocument = (page: Page) =>
  page.evaluate(() => ((window as unknown as { __sameDocument: boolean }).__sameDocument = true))
const sameDocument = (page: Page) =>
  page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument === true)

test('a dead URL answers 404, inside the layout, noindexed, with pages for its words', async ({
  request,
}) => {
  const response = await request.get(DEAD)
  expect(response.status()).toBe(404)
  const html = await response.text()
  expect(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1]).toContain('Página no encontrada')
  expect(html).toMatch(/<meta\b[^>]+name="robots"[^>]*content="noindex/)
  // The site's own header and footer, not the bare failure page.
  expect(html).toContain('class="skip-link"')
  expect(html).not.toContain('class="error-page"')
  // The words of the dead path become anchors to the pages that answer them.
  expect(html).toContain('data-cta="not-found-suggestion"')
  expect(html).toContain('href="/alquileres-uruguay"')
  expect(html).not.toContain('adsbygoogle')
})

test('the 404 searches without reloading the page', async ({ page }) => {
  await page.goto(DEAD)
  await ready(page)
  const input = page.locator('.nf__search input')
  await expect(input).toHaveValue('alquileres pocitos viejo')
  await markDocument(page)
  await input.fill('dolar')
  await input.press('Enter')
  await expect(page).toHaveURL(/\/buscar\?q=dolar$/)
  await expect(page.locator('h1')).toContainText('dolar')
  expect(await sameDocument(page)).toBe(true)
})

test('/buscar: Enter searches in the app, and Back returns to the previous search', async ({
  page,
}) => {
  await page.goto('/buscar?q=dsfsdf')
  await ready(page)
  await markDocument(page)
  const input = page.locator('.search-page__form input')
  await input.fill('prestamo')
  await input.press('Enter')
  await expect(page).toHaveURL(/\/buscar\?q=prestamo$/)
  await expect(page.locator('h1')).toContainText('prestamo')
  await expect(page.locator('#cu-search-listbox, .search-page a').first()).toBeVisible()
  expect(await sameDocument(page)).toBe(true)
  await page.goBack()
  await expect(page).toHaveURL(/\/buscar\?q=dsfsdf$/)
  await expect(page.locator('[data-testid="empty-results"]')).toBeVisible()
  expect(await sameDocument(page)).toBe(true)
})

test('a plain <a> to a page of the site navigates in the app', async ({ page }) => {
  await page.goto('/buscar')
  await ready(page)
  await markDocument(page)
  await page.evaluate(() => {
    const a = document.createElement('a')
    a.href = '/glosario'
    a.id = 'plain-link'
    a.textContent = 'glosario'
    document.querySelector('main')?.prepend(a)
  })
  await page.locator('#plain-link').click()
  await expect(page).toHaveURL(/\/glosario$/)
  await expect(page.locator('h1')).toContainText('Glosario')
  expect(await sameDocument(page)).toBe(true)
})

for (const width of [1287, 390]) {
  test(`/buscar head fits its content (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/buscar?q=dsfsdf')
    await ready(page)
    const box = await page.locator('header.page-head').boundingBox()
    // Title + form: was 272 px at 1287 (40 + chip + 48 + title + 20 + form + 40).
    expect(box!.height).toBeLessThan(width > 960 ? 150 : 190)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`captures (${theme}, ${width} px)`, async ({ page }) => {
      test.skip(!SHOTS, 'only with shots')
      await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
      await page.setViewportSize({ width, height: 900 })
      mkdirSync(OUT, { recursive: true })
      for (const [name, route] of [
        ['404', DEAD],
        ['buscar-vacio', '/buscar?q=dsfsdf'],
        ['buscar', '/buscar'],
        ['glosario', '/glosario'],
      ] as const) {
        await page.goto(route)
        await ready(page)
        await page.waitForTimeout(1200)
        await page.screenshot({ path: join(OUT, `${name}-${theme}-${width}.png`) })
      }
    })
  }
}
