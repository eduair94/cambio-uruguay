import { expect, test, type Page } from '@playwright/test'

// Every page's H1 and H2s are drawn at the title roles of DESIGN.md ("The One Scale Rule").
// `tests/unit/typeScale.test.ts` reads the class in the source; this reads the size the browser
// ends up with, where a page rule or a Vuetify utility can still win over the class.
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) it also visits templates that
// need data, reading the API from production, and keeps a capture of each one.
test.use({ extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' }, serviceWorkers: 'block' })

const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const SITE = 'https://cambio-uruguay.com'

type Role = 'page' | 'section' | 'content'

/** The clamps of `cu-page-title`, `cu-section-title` and `cu-content-title`, in px. */
const SIZE: Record<Role, (width: number) => number> = {
  page: width => Math.min(40, Math.max(24.8, width * 0.044)),
  section: width => Math.min(28, Math.max(21.6, width * 0.03)),
  content: width => Math.min(34, Math.max(24, width * 0.03)),
}

/** The same for the H2s, by class: a page's own `h2` rule must not resize one. */
const H2_SIZE: Record<string, (width: number) => number[]> = {
  'cu-section-title': width => [SIZE.section(width)],
  'cu-content-title': width => [SIZE.content(width)],
  // 16 px in the results bar of a directory on a phone, next to its buttons.
  'cu-block-title': width => (width < 600 ? [20, 16] : [20]),
  'cu-eyebrow': () => [12],
}

/** One page per template that draws from the bundle, without a database. */
const STATIC_PAGES: [string, Role][] = [
  ['/a-quien-le-reclamo-uruguay', 'page'],
  ['/comparar-plataformas-dolar-uruguay', 'page'],
  ['/guias/aumento-de-jubilaciones-uruguay', 'page'],
  ['/importar', 'page'],
  ['/impuesto-temu-uruguay', 'page'],
  ['/preguntas-frecuentes', 'page'],
  ['/reclamo-sodimac-compra-cancelada', 'page'],
  ['/tarjetas-de-credito-uruguay', 'page'],
  ['/mapa', 'section'],
]

/** Only templates that still draw their title when this server's own API answers with an error. */
const DATA_PAGES: [string, Role][] = [
  ['/alquiler-ideal-uruguay', 'page'],
  ['/autos-usados-uruguay', 'page'],
  ['/inmobiliarias-uruguay', 'page'],
  ['/oportunidades-inmobiliarias-uruguay', 'section'],
  ['/sillas-escritorio-uruguay', 'page'],
  ['/sillas-escritorio-uruguay/precios', 'page'],
  ['/sucursales/brou', 'page'],
  ['/venta-viviendas-uruguay', 'page'],
]

async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const root = document.querySelector('#__nuxt') as (Element & { __vue_app__?: unknown }) | null
    return Boolean(root?.__vue_app__)
  })
}

async function open(page: Page, path: string) {
  if (!SHOTS) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    return hydrated(page)
  }
  await page.route('**/api/**', async (route, request) => {
    const url = new URL(request.url())
    if (request.method() !== 'GET' || url.hostname !== 'localhost') return route.continue()
    try {
      await route.fulfill({
        response: await route.fetch({ url: SITE + url.pathname + url.search }),
      })
    } catch {
      await route.abort()
    }
  })
  // Client navigation: the server of this run has no database, the browser reads production's API.
  await page.goto('/offline', { waitUntil: 'domcontentloaded' })
  await hydrated(page)
  await page.evaluate(to => {
    const root = document.querySelector('#__nuxt') as unknown as {
      __vue_app__: {
        config: { globalProperties: { $router: { push: (to: string) => Promise<unknown> } } }
      }
    }
    return root.__vue_app__.config.globalProperties.$router.push(to).then(() => undefined)
  }, path)
  await page.waitForTimeout(2500)
}

for (const { width, theme } of [
  { width: 1366, theme: 'dark' },
  { width: 1366, theme: 'light' },
  { width: 360, theme: 'dark' },
  { width: 360, theme: 'light' },
] as const) {
  for (const [path, role] of SHOTS ? [...STATIC_PAGES, ...DATA_PAGES] : STATIC_PAGES) {
    // The size does not depend on the theme: the second one is only for the captures.
    if (!SHOTS && (theme === 'light') !== (width === 360)) continue
    test(`h1 of ${path} at ${width} px (${theme})`, async ({ page }) => {
      await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
      await page.setViewportSize({ width, height: 800 })
      await open(page, path)
      const title = page.locator('h1:visible')
      await expect(title).toHaveCount(1)
      if (SHOTS) {
        const name = path.slice(1).replace(/\//g, '_')
        await page.screenshot({ path: `test-results/h1-${width}-${theme}-${name}.png` })
      }
      const drawn = await title.evaluate(el => ({
        size: parseFloat(getComputedStyle(el).fontSize),
        overflow: document.documentElement.scrollWidth - innerWidth,
      }))
      expect(drawn.size).toBeCloseTo(SIZE[role](width), 0)
      const headings = await page.locator('h2:visible:not(.d-sr-only)').evaluateAll(els =>
        els.map(el => ({
          text: (el.textContent ?? '').trim().slice(0, 60),
          classes: [...el.classList],
          size: parseFloat(getComputedStyle(el).fontSize),
        }))
      )
      const offScale = headings.filter(({ classes, size }) => {
        const role = classes.find(name => name in H2_SIZE)
        return !role || !H2_SIZE[role]!(width).some(step => Math.abs(size - step) < 0.6)
      })
      expect(offScale).toEqual([])
      expect(drawn.overflow).toBeLessThanOrEqual(0)
    })
  }
}
