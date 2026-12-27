import { expect, test } from '@playwright/test'

test.setTimeout(120_000)

/** Click until Vue has hydrated — clicks landing before hydration are lost. */
async function clickUntilActive(page: import('@playwright/test').Page, testId: string) {
  const btn = page.locator(`[data-testid="${testId}"]`)
  await expect(btn).toBeVisible({ timeout: 30_000 })
  await expect(async () => {
    const active = (await btn.getAttribute('class'))?.includes('v-btn--active')
    if (!active) await btn.click()
    expect((await btn.getAttribute('class')) ?? '').toContain('v-btn--active')
  }).toPass({ timeout: 60_000 })
  return btn
}

const visibleRows = (page: import('@playwright/test').Page) =>
  page.locator('[data-testid="casas-row"]:visible')

test('casas directory renders the comparison with reputation + live data', async ({ page }) => {
  await page.goto('/casas-de-cambio')

  await expect(page.locator('h1')).toContainText(/casas de cambio/i, { timeout: 90_000 })

  // Structural anchors
  // Folded, but whole in the HTML: the methodology, the reviews date and what a dash means.
  const methodology = page.locator('[data-testid="casas-methodology"]')
  await expect(methodology).toBeVisible()
  await expect(methodology.locator('li')).toHaveCount(5)
  await expect(page.locator('[data-testid="casas-faq"]')).toBeVisible()

  // The comparison renders one row per tracked house (desktop table + mobile
  // cards share the testid; only one set is visible per viewport, both exist).
  await expect(async () => {
    expect(await visibleRows(page).count()).toBeGreaterThan(20)
  }).toPass({ timeout: 30_000 })

  // Desktop has its own row of filters; the Filters bar is the phone's.
  await expect(page.getByTestId('car-toolbar')).toBeHidden()
  await expect(page.locator('[data-testid="casas-sort"]')).toBeVisible()

  for (const origin of ['oca', 'santander', 'scotiabank']) {
    await expect(page.locator(`a[href$="/casa/${origin}"]:visible`).first()).toBeVisible()
  }

  // Best-for picks resolve to concrete houses once data is in.
  await expect(page.locator('[data-testid="casas-pick-coverage"]')).toBeVisible()

  // The page's own JSON-LD graph is embedded (Article + ItemList + FAQPage) —
  // the layout injects a separate site-wide graph, so scan every script tag.
  const ldScripts = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll(nodes => nodes.map(n => n.textContent || ''))
  const pageGraph = ldScripts.find(s => s.includes('FinancialService'))
  expect(pageGraph).toBeTruthy()
  expect(pageGraph).toContain('FAQPage')
  expect(pageGraph).toContain('ItemList')
  expect(pageGraph).not.toContain('aggregateRating')
})

test('casas directory category filter narrows the rows', async ({ page }) => {
  await page.goto('/casas-de-cambio')
  await expect(page.locator('h1')).toContainText(/casas de cambio/i, { timeout: 90_000 })

  const bancoBtn = await clickUntilActive(page, 'casas-cat-banco')

  // Only the banks remain. Asserted against the shipped dataset rather than a
  // hard-coded 5, so adding a bank does not silently rot this test.
  const { CASAS_REPUTATION } = await import('../../utils/casasDirectory')
  const expectedBanks = CASAS_REPUTATION.filter(c => c.category === 'banco').length
  expect(expectedBanks).toBeGreaterThan(0)
  await expect(async () => {
    expect(await visibleRows(page).count()).toBe(expectedBanks)
  }).toPass({ timeout: 15_000 })

  // Re-clicking the active button must NOT empty the table: the toggle is
  // `mandatory`, so the category can never fall back to undefined.
  await bancoBtn.click()
  await page.waitForTimeout(500)
  await expect(async () => {
    expect(await visibleRows(page).count()).toBe(expectedBanks)
  }).toPass({ timeout: 10_000 })

  // The choice is shareable.
  await expect(page).toHaveURL(/tipo=banco/)
})

test('department filter matches both spellings and links to the department page', async ({
  page,
}) => {
  await page.goto('/casas-de-cambio')
  await expect(page.locator('h1')).toContainText(/casas de cambio/i, { timeout: 90_000 })

  const select = page.locator('[data-testid="casas-dept"]')
  await expect(select).toBeVisible({ timeout: 30_000 })

  // The selector must list each department exactly once. The live payload
  // spells four of them both with and without accents (PAYSANDU/PAYSANDÚ), and
  // a raw dedupe used to show 23 options for 19 departments.
  await expect(async () => {
    await select.locator('.v-field').click()
    const options = await page.locator('.v-overlay-container .v-list-item-title').allInnerTexts()
    expect(options.length).toBeGreaterThan(10)
    const normalized = options.map(o =>
      o
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036F]/g, '')
        .toUpperCase()
    )
    expect(new Set(normalized).size).toBe(normalized.length)
  }).toPass({ timeout: 30_000 })
  await page.keyboard.press('Escape')

  // `?dep=` is slug-based, so it resolves whichever way the houses spell it.
  await page.goto('/casas-de-cambio?dep=san-jose')
  await expect(page.locator('h1')).toContainText(/casas de cambio/i, { timeout: 90_000 })
  await expect(async () => {
    const names = await visibleRows(page).allInnerTexts()
    // Both spellings must be represented: BROU/Santander publish "SAN JOSE",
    // OCA/Cambilex publish "SAN JOSÉ". Picking one used to hide the other pair.
    expect(names.join(' ')).toMatch(/BROU/i)
    expect(names.join(' ')).toMatch(/OCA|Cambilex/i)
  }).toPass({ timeout: 30_000 })

  await expect(page.locator('[data-testid="casas-dept-link"]')).toHaveAttribute(
    'href',
    /\/dolar\/san-jose$/
  )
})

test('per-type pages render their own slice, title and canonical', async ({ page }) => {
  for (const [slug, heading] of [
    ['bancos', /bancos/i],
    ['fintech', /fintech/i],
  ] as const) {
    await page.goto(`/casas-de-cambio/${slug}`)
    await expect(page.locator('h1')).toContainText(heading, { timeout: 90_000 })

    await expect(async () => {
      expect(await visibleRows(page).count()).toBeGreaterThan(0)
    }).toPass({ timeout: 30_000 })

    // Own canonical, not the parent's.
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new RegExp(`/casas-de-cambio/${slug}$`)
    )

    // The category toggle is gone: the URL already fixes the slice.
    await expect(page.locator('[data-testid="casas-cat-banco"]')).toHaveCount(0)
    // ...and the type nav links back to the full directory.
    await expect(page.locator('[data-testid="casas-type-all"]')).toBeVisible()
  }
})

test('the filters open full screen on a phone and as the end-side drawer on a tablet', async ({
  page,
}) => {
  // Reduced motion: measured mid-transition the sheet would still be below the fold.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/casas-de-cambio')
  await expect(page.locator('h1')).toContainText(/casas de cambio/i, { timeout: 90_000 })

  const dialog = page.getByTestId('car-mobile-filters-dialog')
  const panel = dialog.locator('.car-panel--dialog')
  const box = async () => {
    const rect = await panel.boundingBox()
    return rect && [rect.x, rect.y, rect.width, rect.height].map(value => Math.round(value))
  }
  const open = () =>
    expect(async () => {
      if (!(await dialog.isVisible())) await page.getByTestId('car-filters-trigger').click()
      await expect(panel).toBeVisible({ timeout: 2_000 })
    }).toPass({ timeout: 60_000 })

  await open()
  await expect(dialog).toHaveClass(/\bcu-filter-drawer\b/)
  await expect(dialog).toHaveClass(/\bcar-filters-drawer\b/)
  await expect(dialog).toHaveClass(/\bv-dialog--fullscreen\b/)
  await expect.poll(box).toEqual([0, 0, 390, 844])

  // Turning the phone past 600 px with the filters open: they become the drawer, still open.
  await page.setViewportSize({ width: 768, height: 1024 })
  await expect(dialog).toBeVisible()
  await expect(dialog).not.toHaveClass(/\bv-dialog--fullscreen\b/)
  await expect.poll(box).toEqual([768 - 420, 0, 420, 1024])
  await dialog.getByTestId('car-filters-close').click()
  await expect(dialog).toBeHidden()

  // Back closes them and stays on the page, even when it is the first one of the visit.
  await open()
  await page.goBack()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/casas-de-cambio$/)

  // Opened at tablet width from the start, the same drawer.
  await open()
  await expect(dialog).not.toHaveClass(/\bv-dialog--fullscreen\b/)
  await expect.poll(box).toEqual([768 - 420, 0, 420, 1024])
})

test('an unknown type slug 404s instead of rendering an empty table', async ({ page }) => {
  const response = await page.goto('/casas-de-cambio/cripto')
  expect(response?.status()).toBe(404)
})

test('on a phone the filters live in the drawer, over the same list', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/casas-de-cambio')
  await expect(page.locator('h1')).toContainText(/casas de cambio/i, { timeout: 90_000 })

  // The first house is in the first screens, not after the picks and the methodology.
  const first = await visibleRows(page).first().boundingBox()
  expect(first!.y).toBeLessThan(1000)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

  const dialog = page.getByTestId('car-mobile-filters-dialog')
  await expect(async () => {
    if (!(await dialog.isVisible())) await page.getByTestId('car-filters-trigger').click()
    await expect(dialog.getByTestId('casas-cat-banco')).toBeVisible({ timeout: 2_000 })
  }).toPass({ timeout: 60_000 })
  await dialog.getByTestId('casas-cat-banco').click()

  const { CASAS_REPUTATION } = await import('../../utils/casasDirectory')
  const banks = CASAS_REPUTATION.filter(c => c.category === 'banco').length
  const apply = dialog.getByTestId('car-filters-apply')
  await expect(apply).toContainText(String(banks))
  await apply.click()
  await expect(dialog).toBeHidden()
  await expect(visibleRows(page)).toHaveCount(banks)
  await expect(page.getByTestId('car-filters-trigger')).toContainText('(1)')

  // Ten houses at first; the button brings the rest.
  await page.getByTestId('casas-clear').click()
  await expect(visibleRows(page)).toHaveCount(10)
  await page.getByTestId('casas-show-all').click()
  await expect(visibleRows(page)).toHaveCount(CASAS_REPUTATION.length)
})
