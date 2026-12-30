import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { RegistryBranch, RegistryInstitution, RegistryResponse } from '../../utils/bcuRegistry'

/**
 * /casas-de-cambio-habilitadas-bcu. El render del servidor lee el API de producción: sale con la
 * lista o, si no contesta, con el aviso «todavía no hay lectura»; las dos formas contestan 200 y
 * ninguna publica ceros. Para ver la lista llena se entra navegando desde /casas-de-cambio, así el pedido a
 * /api/bcu-registry sale del navegador y se contesta con un registro de prueba. Las capturas quedan
 * en test-results/casas-habilitadas-bcu/.
 */
const ROUTE = '/casas-de-cambio-habilitadas-bcu'
const OUT = join('test-results', 'casas-habilitadas-bcu')

test.setTimeout(180_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const branch = (n: string, over: Partial<RegistryBranch> = {}): RegistryBranch => ({
  n,
  name: `Sucursal ${n}`,
  address: `Avenida de Prueba ${n}00`,
  locality: 'MONTEVIDEO',
  department: 'MONTEVIDEO',
  phone: '2900 0000',
  hours: 'Lunes a viernes de 10 a 18',
  notes: '',
  status: 'active',
  firstSeenAt: '2026-12-11T09:00:00.000Z',
  closedSeenAt: null,
  lat: null,
  lng: null,
  ...over,
})

const institution = (
  nroinst: string,
  over: Partial<RegistryInstitution> = {}
): RegistryInstitution => ({
  nroinst,
  category: 'casa',
  name: `CAMBIO DE PRUEBA ${nroinst} S.A.`,
  razonSocial: `CAMBIO DE PRUEBA ${nroinst} S.A.`,
  nombreFantasia: '',
  address: `Calle de Prueba ${nroinst}`,
  phone: '2900 1111',
  website: '',
  email: '',
  status: 'active',
  firstSeenAt: '2026-12-11T09:00:00.000Z',
  removedAt: null,
  bcuUrl: `https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=${nroinst}`,
  origin: null,
  hasRates: false,
  research: null,
  branches: [branch('1')],
  ...over,
})

const FIXTURE: RegistryResponse = {
  updatedAt: '2026-12-11T09:00:00.000Z',
  baselineAt: '2026-12-11T09:00:00.000Z',
  counts: { active: 4, tracked: 2, withRates: 2, untracked: 2, removed: 0, branchesActive: 7 },
  institutions: [
    institution('101', {
      nombreFantasia: 'Cambio Uno',
      origin: 'cambio_uno',
      hasRates: true,
      website: 'www.cambiouno.example',
      branches: [
        branch('1'),
        branch('2'),
        branch('3', { department: 'MALDONADO', locality: 'PUNTA DEL ESTE' }),
      ],
    }),
    institution('102', { nombreFantasia: 'Cambio Dos', origin: 'cambio_dos', hasRates: true }),
    institution('201', {
      category: 'esf',
      name: 'SERVICIOS FINANCIEROS DE PRUEBA S.A.',
      research: {
        brand: 'Pagos de Prueba',
        instagram: 'https://www.instagram.com/pagos.de.prueba',
        ratesSource: 'instagram',
        ratesUrl: 'https://www.instagram.com/pagos.de.prueba',
        status: 'operating',
        checkedAt: '2026-12-11',
        notes: 'Publica la pizarra en sus historias de Instagram.',
      },
      branches: [
        branch('1', { department: 'SALTO', locality: 'SALTO' }),
        branch('2', { department: 'SALTO', locality: 'SALTO' }),
      ],
    }),
    institution('103', { branches: [branch('1', { department: 'RIVERA', locality: 'RIVERA' })] }),
  ],
  events: [],
}

async function hydrated(page: Page, theme: 'light' | 'dark') {
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme, { timeout: 90_000 })
  const reject = page.getByRole('button', { name: 'Rechazar', exact: true })
  if (await reject.isVisible()) await reject.click()
}

async function noSlide(page: Page) {
  const slide = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(slide).toBeLessThanOrEqual(1)
}

test('el servidor contesta 200 con la lista o diciendo que no hay lectura', async ({ request }) => {
  // El build del CI lee el API de producción: si ya sirve el registro, el HTML trae la lista; si
  // no contesta, trae el aviso. Nunca una página rota ni ceros.
  const response = await request.get(ROUTE)
  expect(response.status()).toBe(200)
  const html = await response.text()
  expect(html).toContain('Casas de cambio habilitadas por el BCU')
  expect(
    html.includes('Todavía no tenemos una lectura del registro') ||
      html.includes('Todos los habilitados')
  ).toBe(true)
  // Sólo el texto que se lee: el nombre de un archivo del build puede traer «NaN» por casualidad
  // (`/_nuxt/BFEngNaN.js` puso en rojo la corrida del 30/12/2026).
  const visible = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')
  expect(visible).toContain('Casas de cambio habilitadas por el BCU')
  expect(visible).not.toMatch(/NaN|undefined habilitados/)
  expect(html).toContain('emp_Serv_Fin_Lst.aspx')
})

for (const width of [360, 1280]) {
  test(`primera carga sin scroll horizontal (${width} px)`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('cu_theme', 'light'))
    await page.setViewportSize({ width, height: 900 })
    await page.goto(ROUTE, { waitUntil: 'domcontentloaded' })
    await hydrated(page, 'light')
    await expect(page.locator('h1')).toHaveText('Casas de cambio habilitadas por el BCU')
    await noSlide(page)
    mkdirSync(OUT, { recursive: true })
    await page.screenshot({ path: join(OUT, `primera-carga-${width}.png`), fullPage: true })
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`registro lleno, filtros y sucursales (${theme}, ${width} px)`, async ({ page }) => {
      await page.route('**/api/bcu-registry**', route =>
        route.fulfill({ json: FIXTURE, headers: { 'cache-control': 'no-store' } })
      )
      await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/casas-de-cambio', { waitUntil: 'domcontentloaded' })
      await hydrated(page, theme)
      await page.locator(`a[href="${ROUTE}"]`).first().click()
      await expect(page).toHaveURL(new RegExp(`${ROUTE}$`))
      await expect(page.getByRole('heading', { name: 'Todos los habilitados' })).toBeVisible({
        timeout: 30_000,
      })

      await expect(page.getByText('4 habilitados.')).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Cambio Uno' })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Pagos de Prueba' })).toBeVisible()
      await expect(page.getByText('Desde el 11/12/2026 no hubo altas')).toBeVisible()
      await noSlide(page)

      mkdirSync(OUT, { recursive: true })
      await page.screenshot({ path: join(OUT, `lleno-${theme}-${width}-fold.png`) })

      // Sin cotización: quedan los dos que el sitio no cotiza, con lo averiguado a mano.
      await page.getByRole('button', { name: 'Sin cotización', exact: true }).click()
      await expect(page.getByText('2 de 4 habilitados con esos filtros.')).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Cambio Uno' })).toHaveCount(0)
      await expect(page.getByText('Publica sus precios en Instagram')).toBeVisible()

      // Las sucursales se despliegan.
      await page.getByRole('button', { name: '2 sucursales' }).click()
      await expect(page.getByText('Avenida de Prueba 200, Salto')).toBeVisible()
      await noSlide(page)
      await page.screenshot({ path: join(OUT, `lleno-${theme}-${width}-full.png`), fullPage: true })
    })
  }
}
