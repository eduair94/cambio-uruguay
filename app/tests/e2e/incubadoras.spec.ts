import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import {
  IDEA_DIMENSIONS,
  ideaDetail,
  ideasResponse,
  type IdeaDoc,
  type IdeaPath,
} from '../../utils/ideaEvaluation'

// /ideas-de-negocio-para-retomar-uruguay and /incubadoras-de-empresas-uruguay in a real browser.
// The CI has no database, so the server answers «unavailable» and the page has to say so; the retry
// is answered here with the reviewed evaluations of the repo, which are the ones the site publishes.
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) it saves both pages.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const IDEAS = '/ideas-de-negocio-para-retomar-uruguay'
const GUIDE = '/incubadoras-de-empresas-uruguay'

test.setTimeout(120_000)
test.use({ serviceWorkers: 'block' })

type Reviewed = Record<string, NonNullable<IdeaDoc['evaluation']> & { momentPassed: boolean }>

const reviewed: Reviewed = JSON.parse(
  readFileSync(
    new URL('../../../classes/incubadoras/reviewedEvaluations.json', import.meta.url),
    'utf8'
  )
)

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
    source,
    name: slug.replaceAll('-', ' '),
    url: `https://example.com/${slug}`,
    startYear: 2010 + (index % 14),
    site: index % 5 ? null : { status: 'up', checkedAt: '2026-12-23' },
    listed: true,
    evaluation,
    score,
    path,
  }
})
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
    const key = decodeURIComponent(new URL(route.request().url()).pathname.split('/').at(-1)!)
    return route.fulfill({ json: ideaDetail(docs.find(doc => doc.key === key)!) })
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
  await expect(dialog.getByRole('link', { name: 'Ficha oficial' })).toHaveAttribute(
    'rel',
    /nofollow/
  )
  await page.goBack()
  await expect(dialog).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`${IDEAS}`))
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
    await shot('ficha', false)
  })
