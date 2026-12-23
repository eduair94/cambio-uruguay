import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import {
  IDEA_DIMENSIONS,
  ideasResponse,
  type IdeaDoc,
  type IdeaPath,
} from '../../utils/ideaEvaluation'
import type { IdeaDossier } from '../../utils/ideaDossier'
import { ideaPage, ideaPath, stopReading } from '../../utils/ideaPage'

// /ideas-de-negocio-para-retomar-uruguay and /incubadoras-de-empresas-uruguay in a real browser.
// The CI has no database, so the server answers «unavailable» and the page has to say so; the retry
// is answered here with the reviewed evaluations and dossiers of the repo, which are the ones the site
// publishes.
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) it saves both pages.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const IDEAS = '/ideas-de-negocio-para-retomar-uruguay'
const GUIDE = '/incubadoras-de-empresas-uruguay'

test.setTimeout(120_000)
test.use({ serviceWorkers: 'block' })

type Reviewed = Record<string, NonNullable<IdeaDoc['evaluation']> & { momentPassed: boolean }>

const readReviewed = (file: string) =>
  JSON.parse(readFileSync(new URL(`../../../classes/incubadoras/${file}`, import.meta.url), 'utf8'))
const reviewed: Reviewed = readReviewed('reviewedEvaluations.json')
const dossiers: Record<string, IdeaDossier> = readReviewed('reviewedDossiers.json')

const docs: IdeaDoc[] = Object.entries(reviewed).map(([key, evaluation], index) => {
  const [source, slug] = key.split(':') as [IdeaDoc['source'], string]
  const score = Math.round(
    IDEA_DIMENSIONS.reduce((sum, { id, weight }) => sum + (weight * evaluation.scores[id]) / 3, 0)
  )
  const { capital, permisos } = evaluation.scores
  const path: IdeaPath = evaluation.momentPassed
    ? 'paso'
    : capital <= 1 || permisos <= 1
      ? 'invertir'
      : score >= 65
        ? 'probar'
        : 'vender'
  return {
    key,
    pageSlug: slug.replace(/-+/g, '-').replace(/-$/, ''),
    source,
    name: slug.replaceAll('-', ' '),
    url: `https://example.com/${slug}`,
    startYear: 2010 + (index % 14),
    website: `https://www.${slug}.example/`,
    accounts: ['https://www.instagram.com/proyecto/'],
    record: [
      { label: 'Estado', value: 'Suspendido' },
      { label: 'Inicio, según el CIE', value: String(2010 + (index % 14)) },
    ],
    dossier: dossiers[key] ?? null,
    site: index % 5 ? null : { status: 'up', checkedAt: '2026-12-23' },
    listed: true,
    evaluation,
    score,
    path,
  }
})
const pageOf = (slug: string) =>
  ideaPage(
    docs.find(doc => doc.pageSlug === slug)!,
    docs
  )!
const list = ideasResponse(
  {
    checkedAt: '2026-12-23',
    counts: { 'cie-ort': { stopped: 93, finished: 95, active: 120 } },
  },
  docs
)

async function openWithIdeas(page: Page) {
  await page.route('**/api/incubadoras/ideas', route => route.fulfill({ json: list }))
  await page.route('**/api/incubadoras/ideas/*', route => {
    const slug = new URL(route.request().url()).pathname.split('/').at(-1)!
    return route.fulfill({ json: pageOf(slug) })
  })
  await page.goto(IDEAS)
  const picks = page.locator('#para-probar-ahora')
  // The button answers once the page is hydrated.
  await expect(async () => {
    if (!(await picks.isVisible()))
      await page.getByRole('button', { name: 'Reintentar' }).click({ timeout: 2_000 })
    await expect(picks).toBeVisible({ timeout: 2_000 })
  }).toPass()
}

// The header has its own «Buscar».
const searchBox = (page: Page) => page.locator('#todas').getByRole('textbox', { name: 'Buscar' })

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)

test('without a database it says so, and the retry brings the ideas', async ({ page }) => {
  await openWithIdeas(page)
  await expect(page.getByRole('button', { name: 'Reintentar' })).toHaveCount(0)
  await expect(page.locator('#para-probar-ahora li')).toHaveCount(list.picks.length)
})

test('the groups, the search and «clear» filter the list', async ({ page }) => {
  await openWithIdeas(page)
  const count = page.locator('#resultados')
  await expect(count).toHaveText(`${list.ideas.length} ideas`)

  const tryNow = page.locator('#todas').getByRole('button', { name: 'Para probar ahora' }).first()
  await tryNow.click()
  await expect(tryNow).toHaveAttribute('aria-pressed', 'true')
  await expect(count).toHaveText(
    `${list.ideas.filter(idea => idea.path === 'probar').length} ideas`
  )

  await searchBox(page).fill('zzzz')
  await expect(page.getByText('Ninguna idea con estos filtros')).toBeVisible()
  await page.locator('#todas').getByRole('button', { name: 'Limpiar filtros' }).click()
  await expect(count).toHaveText(`${list.ideas.length} ideas`)
})

test('a card opens its evaluation and «back» closes it', async ({ page }) => {
  await openWithIdeas(page)
  // One that is not among the picks: its evaluation is asked for when it opens.
  const idea = list.ideas.find(row => row.path === 'vender')!
  await searchBox(page).fill(idea.name)
  await page
    .locator('#todas')
    .getByRole('button', { name: `Ver la evaluación de ${idea.name}`, exact: true })
    .click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Lo que la IA no resuelve')).toBeVisible()
  await page.goBack()
  await expect(dialog).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`${IDEAS}`))
})

test('the notice of the popup shows its whole text', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await openWithIdeas(page)
  const idea = list.ideas.find(row => pageOf(row.slug).site?.status === 'up')!
  await searchBox(page).fill(idea.name)
  await page
    .locator('#todas')
    .getByRole('button', { name: `Ver la evaluación de ${idea.name}`, exact: true })
    .click()
  const alert = page.getByRole('dialog').locator('.v-alert')
  await expect(alert).toContainText('Escribiles antes de empezar')
  // It was cut to 16 px: the grid was also the scroller of the popup.
  await expect
    .poll(() =>
      alert.evaluate(box => box.clientHeight >= box.scrollHeight && box.clientHeight > 30)
    )
    .toBe(true)
})

/** Opens the page of a project from the list, as a reader does: the CI has no database for its SSR. */
async function openProject(page: Page, slug: string) {
  await openWithIdeas(page)
  const { name } = pageOf(slug)
  await searchBox(page).fill(name)
  await page.locator('#todas').getByRole('link', { name, exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`${ideaPath(slug)}$`))
  await expect(page.locator('h1')).toContainText(name)
}

const slugWhere = (matches: (idea: ReturnType<typeof pageOf>) => boolean) =>
  list.ideas.find(row => matches(pageOf(row.slug)))!.slug
const UNKNOWN = slugWhere(
  idea => stopReading(idea).kind === 'unknown' && (idea.dossier?.facts.length ?? 0) > 2
)

test('the page of a project says nobody published the reason, and shows what was', async ({
  page,
}) => {
  await openProject(page, UNKNOWN)
  await expect(page.locator('#por-que-se-detuvo')).toContainText('Nadie publicó por qué se detuvo')
  const { facts } = pageOf(UNKNOWN).dossier!
  const published = page.locator('#lo-publicado')
  await expect(published.getByRole('listitem')).toHaveCount(facts.length)
  await expect(published.getByRole('link').first()).toHaveAttribute('href', facts[0]!.url)
  await expect(page.locator('#retomarla')).toContainText('no el motivo por el que paró')
})

for (const [width, theme] of [
  [360, 'light'],
  [360, 'dark'],
  [740, 'light'],
  [1280, 'light'],
  [1280, 'dark'],
] as const)
  test(`both pages fit at ${width} px ${theme}`, async ({ page }) => {
    await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
    await page.setViewportSize({ width, height: 900 })
    const shot = async (name: string, fullPage = true) => {
      if (!SHOTS) return
      await page.waitForTimeout(600)
      const path = test.info().outputPath(`${name}-${width}-${theme}.png`)
      await page.screenshot({ path, fullPage })
    }

    await page.goto(GUIDE)
    await expect(page.locator('h1')).toBeVisible()
    expect(await sidewaysScroll(page)).toBe(false)
    await shot('guia')

    await openWithIdeas(page)
    expect(await sidewaysScroll(page)).toBe(false)
    await shot('ideas')
    await page.locator('#para-probar-ahora').getByRole('button').first().click()
    await expect(page.getByRole('dialog').getByText('Las notas')).toBeVisible()
    await shot('popup', false)

    await openProject(page, UNKNOWN)
    expect(await sidewaysScroll(page)).toBe(false)
    await shot('proyecto')
  })
