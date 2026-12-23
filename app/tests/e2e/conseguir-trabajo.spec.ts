import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { JOB_EMPLOYERS } from '../../utils/jobEmployersData'
import {
  NO_CALL_FILTERS,
  WITHOUT_TITLE,
  callDetail,
  callsResponse,
  filterCalls,
  type CallDoc,
} from '../../utils/publicCalls'
import { waitForHydration } from './support/hydration'

// The six pages of «Conseguir trabajo» in a real browser. The CI has no database, so the server answers
// «unavailable» and the page has to say so; the retry is answered here with a few calls as the job
// stores them. With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) it saves the pages.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const HUB = '/conseguir-trabajo-uruguay'
const CALLS = '/llamados-publicos-uruguay'
const EMPLOYERS = '/donde-dejar-el-curriculum-uruguay'
const CV = '/hacer-curriculum-uruguay'
const PROGRAMMES = '/programas-de-empleo-uruguay'
const SHELTER = '/ayuda-si-te-quedas-sin-techo-uruguay'
const TODAY = '2026-12-23'

test.setTimeout(120_000)
test.use({ serviceWorkers: 'block' })

const docs: CallDoc[] = JSON.parse(
  readFileSync(new URL('./fixtures/publicCalls.json', import.meta.url), 'utf8')
)
const list = callsResponse(
  { checkedAt: '2026-12-23T12:00:00.000Z', calls: docs.length, teaching: 40 },
  docs,
  TODAY
)

async function open(page: Page, path: string) {
  await page.goto(path)
  await waitForHydration(page)
}

async function openCalls(page: Page) {
  await page.route('**/api/llamados', route => route.fulfill({ json: list }))
  await page.route('**/api/llamados/*', route => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1)
    return route.fulfill({ json: callDetail(docs.find(doc => doc.callId === id)!) })
  })
  await open(page, CALLS)
  const retry = page.getByRole('button', { name: 'Reintentar' })
  await expect(async () => {
    if (await retry.isVisible()) await retry.click({ timeout: 2_000 })
    await expect(page.locator('#resultados')).toBeVisible({ timeout: 2_000 })
  }).toPass()
}

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)

test('the plan changes with what the reader answers', async ({ page }) => {
  await open(page, HUB)
  const plan = page.locator('.job-plan__groups')
  const before = await plan.textContent()
  await page.locator('.job-plan__question').first().locator('.v-chip').first().click()
  await page.locator('.job-plan__question--wide .v-chip').first().click()
  await expect.poll(() => plan.textContent()).not.toBe(before)
})

test('a place written down stays after reloading, and can be taken out and back', async ({
  page,
}) => {
  await open(page, HUB)
  const tracker = page.locator('.job-tracker')
  await tracker.getByLabel('Anotar otro lugar').fill('Panadería de la esquina')
  await tracker.getByRole('button', { name: 'Anotar', exact: true }).click()
  await expect(tracker.getByRole('listitem')).toHaveCount(1)

  await page.reload()
  await waitForHydration(page)
  await expect(tracker.getByRole('listitem')).toHaveCount(1)
  await tracker.getByRole('button', { name: 'Sacar Panadería de la esquina' }).click()
  await expect(tracker.getByRole('listitem')).toHaveCount(0)
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(tracker.getByRole('listitem')).toHaveCount(1)
})

test('an employer marked as sent appears in the list of the hub', async ({ page }) => {
  await open(page, EMPLOYERS)
  await expect(page.locator('#resultados')).toContainText(String(JOB_EMPLOYERS.length))
  const card = page.getByRole('button', { name: /^Ya lo mandé: / }).first()
  const name = (await card.getAttribute('aria-label'))!.replace('Ya lo mandé: ', '')
  await card.click()
  await expect(page.getByRole('button', { name: `Mandado: ${name}` })).toBeVisible()
  await open(page, HUB)
  await expect(page.locator('.job-tracker').getByRole('listitem')).toContainText(name)
})

test('the calls: says it has none, brings them on retry, filters and opens one', async ({
  page,
}) => {
  await openCalls(page)
  const count = page.locator('#resultados')
  await expect(count).toContainText(`${list.calls.length} llamados abiertos`)

  // A card that fails to draw leaves an empty place in the list.
  const cards = page.getByRole('button', { name: /^Ver qué pide: / })
  await expect(cards).toHaveCount(Math.min(list.calls.length, 12))

  const withoutTitle = filterCalls(list.calls, { ...NO_CALL_FILTERS, studies: WITHOUT_TITLE })
  await page.getByRole('button', { name: /Sin título ni curso/ }).click()
  await expect(count.locator('strong')).toHaveText(String(withoutTitle.length))

  await page
    .getByRole('button', { name: /^Ver qué pide: / })
    .first()
    .click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Cómo anotarte' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Cerrar' }).first().click()
  await expect(dialog).toHaveCount(0)
})

test('the CV is written, kept in the browser and downloaded as a PDF', async ({ page }) => {
  await open(page, CV)
  const builder = page.locator('.cv-builder')
  const download = builder.getByRole('button', { name: 'Bajar el PDF' })
  await expect(download).toBeDisabled()
  await builder.getByLabel('Nombre y apellido').fill('Ana Núñez')
  await builder.getByLabel('Teléfono').fill('099 000 000')
  await builder.getByLabel('Puesto que buscás').fill('Reponedor')
  await builder.locator('.cv-form__kinds .v-chip').first().click()

  const [file] = await Promise.all([page.waitForEvent('download'), download.click()])
  expect(file.suggestedFilename()).toMatch(/\.pdf$/)
  expect(readFileSync((await file.path())!, 'latin1').startsWith('%PDF-')).toBe(true)

  await page.reload()
  await waitForHydration(page)
  await expect(builder.getByLabel('Nombre y apellido')).toHaveValue('Ana Núñez')
})

test('the subsidy says what the company gets', async ({ page }) => {
  await open(page, PROGRAMMES)
  const tool = page.locator('.subsidy')
  await tool.getByLabel('Tu edad').fill('26')
  await tool.getByLabel('Meses sin trabajo en regla').fill('14')
  await expect(tool.getByText(/La empresa puede recibir el/)).toBeVisible()
  await expect(tool.locator('blockquote')).toBeVisible()
})

test('the help page has the phones one tap away', async ({ page }) => {
  await open(page, SHELTER)
  expect(await page.locator('a[href^="tel:"]').count()).toBeGreaterThan(3)
})

for (const [width, theme] of [
  [360, 'light'],
  [360, 'dark'],
  [740, 'light'],
  [1280, 'light'],
  [1280, 'dark'],
] as const)
  test(`the six pages fit at ${width} px ${theme}`, async ({ page }) => {
    await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
    await page.setViewportSize({ width, height: 900 })
    const check = async (name: string, fullPage = true) => {
      await expect(page.locator('h1')).toBeVisible()
      expect(await sidewaysScroll(page), name).toBe(false)
      if (!SHOTS) return
      await page.waitForTimeout(600)
      const path = test.info().outputPath(`${name}-${width}-${theme}.png`)
      await page.screenshot({ path, fullPage })
    }
    for (const [name, path] of [
      ['hub', HUB],
      ['empresas', EMPLOYERS],
      ['programas', PROGRAMMES],
      ['techo', SHELTER],
    ] as const) {
      await open(page, path)
      await check(name)
    }
    await open(page, CV)
    await page.getByLabel('Nombre y apellido').fill('Ana Núñez')
    await page.locator('.cv-form__kinds .v-chip').first().click()
    await check('curriculum')
    await openCalls(page)
    await check('llamados')
    await page
      .getByRole('button', { name: /^Ver qué pide: / })
      .first()
      .click()
    await expect(page.getByRole('heading', { name: 'Cómo anotarte' })).toBeVisible()
    await check('llamado', false)
  })
