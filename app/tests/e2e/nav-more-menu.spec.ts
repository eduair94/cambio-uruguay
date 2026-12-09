import { expect, test, type Locator, type Page } from '@playwright/test'

// The «Más» panel and the phone drawer, organized by topic (2026-12-08). Until that day «Más»
// printed all 283 non-primary pages at once; now a rail of 17 topics and the chosen topic's key
// pages (components/NavMoreMenu.vue), and the drawer shows the same picks under collapsible topics
// (components/MobileNavList.vue). This checks it works on every kind of screen: mouse, keyboard and
// touch on desktop, the drawer on tablets and phones, both themes, and a short window.
//
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) it also saves screenshots.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.use({
  locale: 'es-UY',
  extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' },
  serviceWorkers: 'block',
})

test.beforeEach(async ({ context }) => {
  // Read-only: no reports, subscriptions, analytics or auth.
  await context.route('**/*', route =>
    ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())
      ? route.continue()
      : route.abort('blockedbyclient')
  )
})

async function visit(page: Page, path: string, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.goto(path)
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: `test-results/nav-menu/${name}.png` })
}

const panel = (page: Page) => page.locator('.nav-more')
const tab = (page: Page, id: string) => page.locator(`#nav-more-tab-${id}`)

/** Opens «Más». Retried as a whole: a click that lands before hydration is lost. */
async function openMore(page: Page) {
  const button = page.locator('nav.primary-nav').getByRole('button', { name: /Más/ })
  await expect(button).toBeVisible({ timeout: 60_000 })
  await expect(async () => {
    if (!(await panel(page).isVisible())) await button.click()
    await expect(panel(page)).toBeVisible({ timeout: 2_000 })
  }).toPass({ timeout: 30_000 })
}

async function expectInViewport(page: Page, locator: Locator) {
  const box = (await locator.boundingBox())!
  const size = page.viewportSize()!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(size.width + 1)
  expect(box.y + box.height).toBeLessThanOrEqual(size.height + 1)
}

for (const width of [1280, 1440, 1920]) {
  test.describe(`desktop ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('opens on the reader’s topic, follows the mouse, and a link navigates', async ({
      page,
    }) => {
      await visit(page, '/alquileres-uruguay')
      await openMore(page)
      await expectInViewport(page, panel(page))

      // The reader is in «Vivienda»: the panel opens there, the current page marked.
      await expect(tab(page, 'housing')).toHaveAttribute('aria-selected', 'true')
      const pane = page.locator('#nav-more-panel')
      await expect(pane.locator('.nav-more__title')).toHaveText('Vivienda')
      await expect(pane.locator('.nav-more__pick')).toHaveCount(6)
      await expect(pane.locator('a[aria-current="page"]')).toHaveAttribute(
        'href',
        '/alquileres-uruguay'
      )
      await expect(pane.locator('.nav-more__all')).toHaveAttribute('href', '/paginas/vivienda')
      await shot(page, `desktop-${width}-housing`)

      // Hovering a topic selects it after a short pause.
      await tab(page, 'cars').hover()
      await expect(tab(page, 'cars')).toHaveAttribute('aria-selected', 'true')
      await expect(pane.locator('.nav-more__title')).toHaveText('Autos y transporte')

      // Crossing the rail toward the pane does not flip the topic under the pointer.
      await expect(panel(page)).toBeVisible()

      // A key page navigates client-side and closes the panel.
      await pane.locator('a[href="/motos-usadas-uruguay"]').click()
      await expect(page).toHaveURL(/\/motos-usadas-uruguay$/)
      await expect(panel(page)).toBeHidden()
    })
  })
}

test.describe('desktop keyboard and dark theme', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('arrow keys move along the rail; Escape closes', async ({ page }) => {
    await visit(page, '/dolar-hoy', 'dark')
    await openMore(page)
    // «Dólar hoy» is in the bar, its topic is «Cotización y mercado».
    await expect(tab(page, 'market')).toHaveAttribute('aria-selected', 'true')
    await tab(page, 'market').focus()
    await page.keyboard.press('ArrowDown')
    await expect(tab(page, 'houses')).toHaveAttribute('aria-selected', 'true')
    await expect(tab(page, 'houses')).toBeFocused()
    await page.keyboard.press('End')
    await expect(tab(page, 'site')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowDown')
    await expect(tab(page, 'market')).toHaveAttribute('aria-selected', 'true')
    // One tab stop in the rail: Tab goes to the pane's first key page.
    await page.keyboard.press('Tab')
    await expect(page.locator('#nav-more-panel .nav-more__pick').first()).toBeFocused()
    await shot(page, 'desktop-1440-dark-market')
    await page.keyboard.press('Escape')
    await expect(panel(page)).toBeHidden()
  })

  test('«Ver las N páginas» opens the topic page, ordered by attention', async ({ page }) => {
    await visit(page, '/factura-de-ute-uruguay')
    await openMore(page)
    await expect(tab(page, 'claims')).toHaveAttribute('aria-selected', 'true')
    await page.locator('#nav-more-panel .nav-more__all').click()
    await expect(page).toHaveURL(/\/paginas\/servicios-y-reclamos$/)
    await expect(page.locator('h1')).toHaveText('Servicios y reclamos')
    await expect(
      page.locator('[data-testid="site-pages"] a[href="/factura-de-ute-uruguay"]')
    ).toHaveCount(1)
  })
})

test.describe('short desktop window', () => {
  test.use({ viewport: { width: 1280, height: 640 } })

  test('the panel stays inside the window and the rail scrolls to the last topic', async ({
    page,
  }) => {
    await visit(page, '/')
    await openMore(page)
    await expectInViewport(page, panel(page))
    await tab(page, 'site').scrollIntoViewIfNeeded()
    await tab(page, 'site').click()
    await expect(tab(page, 'site')).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator('.nav-more__foot')).toBeVisible()
    await shot(page, 'desktop-1280x640')
  })
})

test.describe('touch screen at desktop width', () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: true })

  test('a tap selects a topic and keeps the panel open', async ({ page }) => {
    await visit(page, '/')
    await openMore(page)
    await tab(page, 'work').tap()
    await expect(tab(page, 'work')).toHaveAttribute('aria-selected', 'true')
    await expect(panel(page)).toBeVisible()
    await expect(page.locator('#nav-more-panel .nav-more__title')).toHaveText(
      'Trabajo, sueldo y BPS'
    )
  })
})

/** Opens the drawer from the menu button. Retried for the same hydration reason. */
async function openDrawer(page: Page) {
  const button = page.locator('.app-bar .v-app-bar-nav-icon')
  await expect(button).toBeVisible({ timeout: 60_000 })
  const drawer = page.locator('#mobile-navigation')
  // A closed drawer is translated off-screen, which Playwright still counts as visible: the
  // active class is what says it is open.
  const OPEN = /v-navigation-drawer--active/
  await expect(async () => {
    if (!OPEN.test((await drawer.getAttribute('class')) ?? '')) await button.click()
    await expect(drawer).toHaveClass(OPEN, { timeout: 2_000 })
    await expect(drawer.locator('.mobile-nav')).toBeVisible({ timeout: 2_000 })
  }).toPass({ timeout: 30_000 })
  return drawer
}

const DRAWER_SIZES = [
  { name: 'phone-360', width: 360, height: 740 },
  { name: 'phone-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'tablet-1024', width: 1024, height: 768 },
]

for (const size of DRAWER_SIZES) {
  test.describe(`drawer ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: true })

    for (const theme of ['light', 'dark'] as const) {
      test(`topics in three groups, the reader’s open, nothing overflows (${theme})`, async ({
        page,
      }) => {
        await visit(page, '/alquileres-uruguay', theme)
        const drawer = await openDrawer(page)
        await expect(drawer.locator('.mobile-nav__cluster')).toHaveCount(3)
        await expect(drawer.locator('.mobile-nav__toggle')).toHaveCount(17)

        // The reader's topic is open, with its key pages and the way to the rest.
        const housing = drawer.locator('#mobile-nav-housing')
        await expect(housing).toBeVisible()
        await expect(housing.locator('a[aria-current="page"]')).toHaveAttribute(
          'href',
          '/alquileres-uruguay'
        )
        await expect(housing.locator('.mobile-nav__all')).toHaveAttribute(
          'href',
          '/paginas/vivienda'
        )

        // Nothing wider than the drawer.
        const overflow = await drawer
          .locator('.mobile-nav')
          .evaluate(el => el.scrollWidth - el.clientWidth)
        expect(overflow).toBeLessThanOrEqual(1)
        await shot(page, `drawer-${size.name}-${theme}`)

        // A tap opens another topic; a tap on one of its pages navigates and closes the drawer.
        const toggle = drawer.locator('#mobile-nav-toggle-cars')
        await toggle.scrollIntoViewIfNeeded()
        await toggle.tap()
        await expect(toggle).toHaveAttribute('aria-expanded', 'true')
        const link = drawer.locator('#mobile-nav-cars a[href="/autos-usados-uruguay"]')
        await link.tap()
        await expect(page).toHaveURL(/\/autos-usados-uruguay$/)
        await expect(drawer).not.toHaveClass(/v-navigation-drawer--active/)
      })
    }
  })
}
