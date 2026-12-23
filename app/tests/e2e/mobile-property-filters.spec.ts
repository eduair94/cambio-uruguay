import { expect, test, type Locator, type Page } from '@playwright/test'
import { expectCatalogueResults, usePublicCatalogue } from './support/publicCatalogue'
import { siteBarsSettled } from './support/siteBars'

test.use({ extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

// Fresh contexts: no cookie/storage seeds, hidden banners, or forced clicks.
const directories = [
  {
    name: 'rentals',
    path: '/alquileres-uruguay?department=Montevideo&monthlyMax=65000',
    trigger: 'rental-mobile-filters-trigger',
    budget: 'Presupuesto mensual máximo ($)',
    parameter: 'monthlyMax',
    original: '65000',
    next: '55000',
    advanced: 'Características',
    apply: 'Aplicar filtros',
    hasMap: true,
    cheapest: 'Menor alquiler',
    card: '.rental-card',
  },
  {
    name: 'sales',
    path: '/venta-viviendas-uruguay?department=Montevideo&maxPrice=2000000',
    trigger: 'sale-filter-trigger',
    budget: 'Precio hasta',
    // DecimalField (21/12/2026): un campo de texto que no pierde «150.000» al teclear.
    budgetRole: 'textbox' as const,
    parameter: 'maxPrice',
    original: '2000000',
    next: '180000',
    advanced: 'Características',
    apply: 'Ver resultados',
    hasMap: true,
    cheapest: 'Menor precio',
    card: '.sale-card',
  },
  {
    name: 'opportunities',
    path: '/oportunidades-inmobiliarias-uruguay?operation=rent&department=Montevideo&maxPrice=65000',
    trigger: 'opportunity-filter-trigger',
    budget: 'Máximo mensual (UYU)',
    // DecimalField (21/12/2026): un campo de texto que no pierde «150.000» al teclear.
    budgetRole: 'textbox' as const,
    parameter: 'maxPrice',
    original: '65000',
    next: '55000',
    advanced: 'Más filtros',
    apply: 'Ver resultados',
    hasMap: false,
    cheapest: 'Menor precio',
    card: '.opportunity-card',
  },
]

async function clearConsentByChoice(page: Page) {
  const consent = page.getByTestId('cookie-consent-inline')
  await expect(consent).toBeVisible()
  await expect(consent).toHaveCSS('position', 'static')
  // A real gesture gates hydration and preserves the initial visitor experience.
  await expect(async () => {
    await consent.getByRole('button', { name: 'Rechazar', exact: true }).click()
    await expect(consent).toBeHidden({ timeout: 1500 })
  }).toPass({ timeout: 60000 })
}

// On mobile the rental budget lives in the collapsed "Total y gastos comunes" group (its summary
// shows the value); open it if closed, as a person does. Directories without a group are a no-op.
async function revealBudget(page: Page, dialog: Locator, label: string) {
  await expect(dialog).toBeVisible()
  // A group is a VExpansionPanel (the rentals directory) or still a <details> elsewhere.
  const group = dialog
    .locator('details, .v-expansion-panel')
    .filter({ has: page.getByLabel(label, { exact: true }) })
    .first()
  if (
    (await group.count()) &&
    !(await group.evaluate(element =>
      element instanceof HTMLDetailsElement
        ? element.open
        : element.classList.contains('v-expansion-panel--active')
    ))
  )
    await group.locator(':scope > summary, :scope > .v-expansion-panel-title').click()
}

// A collapsible group of the dialog: a VExpansionPanel (the rentals directory, since #498) or still
// a <details> elsewhere. `has` is built from `page`: it is resolved inside each candidate.
function filterGroup(page: Page, dialog: Locator, title: string) {
  return dialog
    .locator('details, .v-expansion-panel')
    .filter({ has: page.locator('summary, .v-expansion-panel-title').filter({ hasText: title }) })
    .first()
}

function groupHeader(group: Locator) {
  return group.locator(':scope > summary, :scope > .v-expansion-panel-title')
}

async function expectGroupOpen(group: Locator, open: boolean) {
  await expect
    .poll(() =>
      group.evaluate(element =>
        element instanceof HTMLDetailsElement
          ? element.open
          : element.classList.contains('v-expansion-panel--active')
      )
    )
    .toBe(open)
}

async function expectReachable(button: Locator) {
  await expect(button).toBeInViewport()
  // Hit-tested until the layout settles: right after a viewport resize the dialog is still being
  // repositioned and the centre point can land on its old place. Something really on top of the
  // button keeps this red.
  await expect(async () => {
    const state = await button.evaluate(element => {
      const box = element.getBoundingClientRect()
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      return {
        width: box.width,
        height: box.height,
        clear: hit === element || element.contains(hit),
      }
    })
    expect(state.width).toBeGreaterThanOrEqual(44)
    expect(state.height).toBeGreaterThanOrEqual(44)
    expect(state.clear).toBe(true)
  }).toPass({ timeout: 5_000 })
}

for (const width of [320, 390]) {
  for (const directory of directories) {
    test(`${directory.name} compact mobile filters keep draft, focus and budget at ${width}px`, async ({
      page,
    }) => {
      // Room for one slow catalogue read retried (support/publicCatalogue.ts) on top of the consent.
      test.setTimeout(240_000)
      await page.setViewportSize({ width, height: 844 })
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      await usePublicCatalogue(page)
      await page.goto(directory.path, { waitUntil: 'domcontentloaded' })
      await clearConsentByChoice(page)
      // Real client navigation also supports review previews whose SSR database
      // differs from the public read-only catalogue used by the browser.
      await page
        .locator('.v-select')
        .filter({ has: page.getByLabel('Ordenar', { exact: true }) })
        .locator('.v-field__input')
        .click()
      await page.getByRole('option', { name: directory.cheapest, exact: true }).click()
      await expectCatalogueResults(page, directory.card)
      const trigger = page.getByTestId(directory.trigger)
      const dialog = page.getByRole('dialog', { name: 'Filtros', exact: true })
      await expect(dialog).toBeHidden()
      await page.evaluate(() => scrollTo(0, 1200))
      await expectReachable(trigger)
      await siteBarsSettled(page)
      const origin = await page.evaluate(() => scrollY)
      const url = page.url()
      await trigger.click()
      await expect(dialog).toBeVisible()
      const advanced = filterGroup(page, dialog, directory.advanced)
      await expectGroupOpen(advanced, false)
      const budget = dialog.getByRole(
        'budgetRole' in directory ? directory.budgetRole : 'spinbutton',
        { name: directory.budget, exact: true }
      )
      await revealBudget(page, dialog, directory.budget)
      await expect(budget).toHaveValue(directory.original)
      await budget.fill(directory.next)
      expect(page.url()).toBe(url)
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(trigger).toBeFocused()
      expect(Math.abs((await page.evaluate(() => scrollY)) - origin)).toBeLessThan(4)
      expect(page.url()).toBe(url)

      await trigger.click()
      await revealBudget(page, dialog, directory.budget)
      await expect(budget).toHaveValue(directory.original)
      const summary = groupHeader(advanced)
      await summary.click()
      await expectGroupOpen(advanced, true)
      await summary.click()
      await expectGroupOpen(advanced, false)
      await budget.fill(directory.next)
      await dialog.getByRole('button', { name: directory.apply, exact: true }).click()
      await expect(dialog).toBeHidden()
      await expect
        .poll(() => new URL(page.url()).searchParams.get(directory.parameter))
        .toBe(directory.next)
      expect(new URL(page.url()).searchParams.get('department')).toBe('Montevideo')

      if (directory.hasMap) {
        await page.getByRole('button', { name: 'Mapa', exact: true }).click()
        await expect.poll(() => new URL(page.url()).searchParams.get('view')).toBe('mapa')
        await expectReachable(trigger)
      }
      await trigger.click()
      await revealBudget(page, dialog, directory.budget)
      await expect(budget).toHaveValue(directory.next)
      await budget.focus()
      await page.setViewportSize({ width, height: 360 })
      const applyButton = dialog.getByRole('button', { name: directory.apply, exact: true })
      // Navigation can finish before the catalogue: Vuetify intentionally disables pointer events
      // while loading. Check geometry once that state ends, without weakening the hit-test. The
      // read is forwarded to production with 45 s of budget, so the wait outlasts it.
      await expect(applyButton).not.toHaveAttribute('aria-busy', 'true', { timeout: 60_000 })
      await expectReachable(applyButton)
      await expectReachable(dialog.getByRole('button', { name: 'Cerrar filtros', exact: true }))
      await page.keyboard.press('Tab')
      expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true)
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(
        false
      )
      expect(errors).toEqual([])
    })
  }
}
