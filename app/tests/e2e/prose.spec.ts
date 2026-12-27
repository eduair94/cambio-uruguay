import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

// A long text is stored as one string with a line per idea (`utils/prose.ts`) and drawn by <ProseText>.
// A page that prints it with {{ }} shows the dashes in the middle of a paragraph and nothing fails, so
// this reads the server HTML of every page that has no parameter, plus some of every family that has one.
const PAGES_DIR = join(import.meta.dirname, '..', '..', 'pages')
const CATEGORIES = [
  ...readFileSync(
    join(import.meta.dirname, '..', '..', 'utils', 'importCategories.ts'),
    'utf8'
  ).matchAll(/^\s+slug: '([a-z0-9-]+)'/gm),
].map(match => `/importar/${match[1]}`)

function staticPages(dir = PAGES_DIR, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.name.includes('[')) return []
    if (entry.isDirectory()) return staticPages(join(dir, entry.name), `${prefix}/${entry.name}`)
    if (!entry.name.endsWith('.vue')) return []
    const name = entry.name.slice(0, -4)
    return [name === 'index' ? prefix || '/' : `${prefix}/${name}`]
  })
}

/** Up to six pages of every family the sitemap lists: one template each, fed by different records. */
function familyPages(paths: string[]): string[] {
  const families = new Map<string, string[]>()
  for (const path of paths) {
    const parts = path.split('/')
    if (parts.length < 3 || ['en', 'pt'].includes(parts[1]!)) continue
    const family = [...parts.slice(0, -1), parts.length].join('/')
    families.set(family, [...(families.get(family) ?? []), path])
  }
  return [...families.values()].flatMap(list => {
    const step = Math.max(1, Math.floor(list.length / 6))
    return list.filter((_, index) => index % step === 0).slice(0, 6)
  })
}

/** The lines of the page's text that still carry the mark of a list. */
function rawLines(html: string): string[] {
  const code =
    /<(?:script|style|textarea|pre|code)\b[\s\S]*?<\/(?:script|style|textarea|pre|code)\b[^>]*>/i
  const texts = html.split(new RegExp(`${code.source}|<[^>]+>`, 'i'))
  return texts.flatMap(text => text.match(/\n- [^\n]{0,80}/g) ?? []).map(line => line.trim())
}

/** A template or a script that broke, unlike a page left without its database. */
const CODE_ERROR = /is not (?:a function|iterable|defined)|not iterable|Cannot read propert/

test('no page prints the lines of a stored text raw', async ({ request }) => {
  test.setTimeout(900_000)
  const listed: { loc: string }[] = await (await request.get('/api/__sitemap__/urls')).json()
  const families = familyPages(listed.map(entry => new URL(entry.loc, 'http://x').pathname))
  for (const family of ['/tarjetas-de-credito-uruguay/', '/comparativas/', '/guias/', '/importar/'])
    expect(families.some(path => path.startsWith(family))).toBe(true)
  const paths = [
    ...new Set([
      ...staticPages(),
      ...CATEGORIES,
      ...families,
      '/glosario/ui',
      '/indicadores/unidad-indexada',
      '/comparativas/tarjetas-de-credito',
    ]),
  ]
  expect(CATEGORIES.length).toBeGreaterThan(5)
  const raw: string[] = []
  const broken: string[] = []
  let read = 0
  const queue = [...paths]
  const failure = async (path: string): Promise<string> => {
    const answer = await request.get(path, { headers: { accept: 'application/json' } })
    return answer.text().catch(() => '')
  }
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let path = queue.shift(); path; path = queue.shift()) {
        const response = await request.get(path, { timeout: 60_000 }).catch(() => null)
        // A page that needs the database or a session may not answer in this build.
        if (!response?.ok()) {
          const reason = response?.status() === 500 ? await failure(path) : ''
          if (CODE_ERROR.test(reason)) broken.push(`${path}: ${reason}`)
          continue
        }
        read++
        for (const line of rawLines(await response.text())) raw.push(`${path}: ${line}`)
      }
    })
  )
  expect(raw).toEqual([])
  expect(broken).toEqual([])
  expect(read).toBeGreaterThan(paths.length * 0.9)
})

// What the reader sees, on request: `TABLE_AUDIT_SHOTS=1`.
for (const path of [
  '/preguntas-frecuentes-aduana-uruguay',
  '/seguro-de-paro-uruguay',
  '/tarjetas-de-credito-uruguay',
  '/importar/celulares-y-radiofrecuencia',
  '/mejores-prestamos-uruguay',
  '/inversiones-uruguay',
  '/certificados-bps-uruguay',
  '/facturar-en-monotributo-uruguay',
  '/prestamo-sin-recibo-de-sueldo-uruguay',
  '/cuanto-sale-transferir-un-auto-uruguay',
  '/mercado-it-uruguay',
  '/que-empresa-abrir-uruguay',
  '/herramientas/costo-real-de-invertir-afuera',
  '/api-cotizaciones-regionales',
])
  test(`${path} fits in a phone`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 360, height: 800 })
    const response = await page.goto(path, { waitUntil: 'load' })
    expect(response?.status()).toBe(200)
    await page.waitForTimeout(2500)
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual(360)
    if (process.env.TABLE_AUDIT_SHOTS !== '1') return
    const panels = page.locator('.v-expansion-panel-title')
    const first = page.locator('.prose-text').first()
    for (let i = 0; i < Math.min(await panels.count(), 2); i++) await panels.nth(i).click()
    await first.scrollIntoViewIfNeeded().catch(() => {})
    await page.waitForTimeout(600)
    mkdirSync('test-results/shots', { recursive: true })
    await page.screenshot({
      path: `test-results/shots/prose${path.replaceAll('/', '_')}.png`,
      fullPage: true,
    })
  })
