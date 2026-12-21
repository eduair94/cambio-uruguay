import { expect, test, type Page } from '@playwright/test'
import { reduceBrands, type BrandsRawData } from '../../utils/bankosBrands'

// /descuentos-con-tarjeta-uruguay, lo que rodea al mapa (rediseño del 21/12/2026):
//   - quien llega sin tarjetas ve el selector primero y la guía como estado vacío de la zona del
//     mapa; quien vuelve con tarjetas guardadas ve, ANTES de que Vue tome la página, el esqueleto
//     del mapa en vez de la guía (y en un teléfono el selector plegado), así nada salta al montar;
//   - debajo del mapa, la comparación por emisor, la de rubros y las reglas son bloques visuales;
//   - las preguntas frecuentes son plegables, con la respuesta en el DOM aunque estén cerradas.
//
// La API va simulada: el CI no tiene base ni salida a las fuentes, así que el resumen del servidor
// llega vacío y las secciones con cifras se miran entrando por navegación interna. Con
// `TABLE_AUDIT_SHOTS=1` (la entrada `shots` del workflow e2e) el resumen sale de producción y se
// guardan capturas en los dos temas, escritorio y teléfono.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PATH = '/descuentos-con-tarjeta-uruguay'

test.setTimeout(180_000)

const RAW: BrandsRawData = {
  brands: {
    cafe: { brandId: 'cafe', name: 'Café Uno', categories: ['Cafeterías'] },
    super: { brandId: 'super', name: 'Super Dos', categories: ['Mercados'] },
    super2: { brandId: 'super2', name: 'Super Cuatro', categories: ['Mercados'] },
    farma: { brandId: 'farma', name: 'Farmacia Tres', categories: ['Farmacias'] },
    resto: { brandId: 'resto', name: 'Resto Cinco', categories: ['Restaurantes'] },
    online: { brandId: 'online', name: 'Tienda Seis', categories: ['Tecnología'] },
  },
  brandLocations: {
    cafe: ['l1', 'l2'],
    super: ['l3', 'l4', 'l5'],
    super2: ['l6'],
    farma: ['l7'],
    resto: ['l8', 'l9', 'l10', 'l11'],
    online: [],
  },
  bankBrands: {
    itau: {
      cafe: { creditDescription: '15% con crédito Itaú', debitDescription: null },
      super: {
        creditDescription: '15% con crédito Itaú',
        debitDescription: '15% con débito Itaú Volar',
      },
      resto: { creditDescription: '25% con Itaú Black', debitDescription: null },
    },
    brou: {
      super: { creditDescription: 'Los miércoles 10% con crédito BROU', debitDescription: null },
      super2: {
        creditDescription: 'Los miércoles 10% con crédito BROU',
        debitDescription: '5% con débito BROU',
      },
      farma: { creditDescription: '20% con crédito BROU', debitDescription: null },
      online: { creditDescription: '20% con crédito BROU', debitDescription: null },
    },
    clubelpais: {
      resto: { creditDescription: null, debitDescription: '20% presentando tarjeta Club El País' },
    },
  },
}

function hubPayload() {
  const reduced = reduceBrands(RAW, {})
  return {
    ...reduced,
    brands: reduced.brands.map(b => ({ ...b, pageSlug: b.locations >= 2 ? b.brandId : null })),
    generatedAt: '2026-12-21T02:54:32.160Z',
  }
}

const DISCOUNTS = {
  source: 'live',
  generatedAt: '2026-12-21T12:00:00.000Z',
  banks: ['itau'],
  brandsCount: 1,
  locationsCount: 1,
  items: [
    {
      locationId: 'cafe-centro',
      brandId: 'cafe',
      brandName: 'Café del Centro',
      categories: ['Restaurantes'],
      keywords: [],
      rating: 4.2,
      lat: -34.9058,
      lng: -56.1913,
      otherBanks: [],
      banks: [
        {
          bankId: 'itau',
          bankName: 'Itaú',
          color: '#EC7000',
          creditDescription: '10% con tarjetas de crédito Itaú',
          debitDescription: null,
          hasCredit: true,
          hasDebit: false,
          availableDays: null,
          matchedKinds: ['credit'],
        },
      ],
    },
  ],
  sources: {
    bankos: { state: 'live', generatedAt: '2026-12-21T12:00:00.000Z' },
    kingui: { state: 'ok', generatedAt: '2026-12-21T04:05:30.000Z' },
  },
  brandOnly: [],
  brandFacts: {},
  products: [],
  today: '2026-12-21',
}

async function mockApis(page: Page) {
  await page.route('**/api/bankos/brands', async route => {
    if (SHOTS) {
      try {
        const live = await route.fetch({ url: `https://cambio-uruguay.com/api/bankos/brands` })
        if (live.ok()) return route.fulfill({ response: live })
      } catch {
        // Sin salida a producción: el catálogo chico de abajo.
      }
    }
    return route.fulfill({ json: hubPayload() })
  })
  await page.route('**/api/bankos/discounts?**', route => route.fulfill({ json: DISCOUNTS }))
  await page.route('**/api/bankos/brand-info', route => route.fulfill({ json: {} }))
}

/** Entra por navegación interna: el resumen se pide entonces desde el navegador (simulado). */
async function openByClientNav(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
  await mockApis(page)
  await page.goto('/acerca')
  await expect(async () => {
    const ready = await page.evaluate(() =>
      Boolean(
        (document.querySelector('#__nuxt') as unknown as { __vue_app__?: unknown })?.__vue_app__
      )
    )
    expect(ready).toBe(true)
  }).toPass({ timeout: 60_000 })
  await page.evaluate(
    path =>
      (
        document.querySelector('#__nuxt') as unknown as {
          __vue_app__: { config: { globalProperties: { $router: { push(to: string): unknown } } } }
        }
      ).__vue_app__.config.globalProperties.$router.push(path),
    PATH
  )
  await expect(page).toHaveURL(new RegExp(`${PATH}$`))
  await expect(page.locator('#comparacion-por-emisor tbody tr').first()).toBeVisible({
    timeout: 60_000,
  })
}

const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

const top = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox())?.y ?? -1

for (const [width, height] of [
  [1280, 900],
  [390, 844],
] as const) {
  for (const theme of ['light', 'dark'] as const) {
    // Las capturas en los dos temas sólo a pedido; sin ellas alcanza con el tema claro.
    if (theme === 'dark' && !SHOTS) continue

    test(`first visit at ${width}px (${theme}): selector first, guide below, visual sections`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await openByClientNav(page, theme)

      // Arriba: la tira de cifras, y el selector antes que la guía.
      await expect(page.locator('.hub-facts')).toContainText('marcas con descuento')
      const guide = page.locator('.results-empty')
      await expect(guide).toContainText('Cómo se usa')
      expect(await top(page, '#tus-tarjetas')).toBeLessThan(await top(page, '.results-empty'))
      // Sin la marca de arranque el esqueleto no existe para quien llega sin tarjetas.
      await expect(page.locator('.results-boot')).toHaveCount(0)

      // Por emisor: cifras, tabla con barra y una ficha por emisor con su ancla.
      const board = page.locator('#comparacion-por-emisor')
      await expect(board.locator('.stat-tile').first()).toBeVisible()
      await expect(board.locator('tbody tr .share-bar').first()).toBeAttached()
      await expect(board.locator('#descuentos-itau')).toContainText('Descuentos Itaú')
      // Las aclaraciones de la tabla se abren a pedido y ya están en el DOM.
      const notes = board.getByRole('button', { name: 'Cómo leer esta tabla' })
      await expect(board.locator('.issuer-board__notes')).toBeHidden()
      await notes.click()
      await expect(board.locator('.issuer-board__notes')).toContainText('Es cobertura, no ahorro')

      // Por rubro: el nombre del rubro lleva a su comparativa.
      const rubros = page.locator('.category-board')
      await expect(rubros.locator('tbody tr').first()).toBeVisible()
      await expect(
        rubros.locator(`a[href*="${PATH}/rubro/"]`).first(),
        'cada página de rubro sigue enlazada desde acá'
      ).toBeAttached()

      // Las reglas, como renglones con ícono; ningún <ol>.
      await expect(page.locator('.reading-rules__list > li')).toHaveCount(3)

      // Preguntas plegables: la respuesta está en el DOM, cerrada, y se abre con un toque.
      const faq = page.getByTestId('faq-block')
      const firstPanel = faq.locator('.v-expansion-panel').first()
      await expect(firstPanel.locator('.v-expansion-panel-text')).toBeHidden()
      expect(
        ((await firstPanel.locator('.v-expansion-panel-text').textContent()) ?? '').trim().length
      ).toBeGreaterThan(20)
      await firstPanel.locator('.v-expansion-panel-title').click()
      await expect(firstPanel.locator('.v-expansion-panel-text')).toBeVisible()

      expect(await noSidewaysScroll(page)).toBe(false)

      if (SHOTS) {
        await firstPanel.locator('.v-expansion-panel-title').click()
        await notes.click()
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.waitForTimeout(500)
        await page.screenshot({ path: test.info().outputPath(`hub-${width}-${theme}-top.png`) })
        for (const [name, selector] of [
          ['issuers', '#comparacion-por-emisor'],
          ['rubros', '.category-board'],
          ['rules', '.reading-rules'],
          ['faq', '[data-testid="faq-block"]'],
        ] as const) {
          await page.locator(selector).scrollIntoViewIfNeeded()
          await page.locator(selector).evaluate(el => el.scrollIntoView({ block: 'start' }))
          await page.waitForTimeout(400)
          await page.screenshot({
            path: test.info().outputPath(`hub-${width}-${theme}-${name}.png`),
          })
        }
        await page.screenshot({
          path: test.info().outputPath(`hub-${width}-${theme}-full.png`),
          fullPage: true,
        })
      }
    })
  }
}

for (const [width, height] of [
  [1280, 900],
  [390, 844],
] as const) {
  test(`returning visitor at ${width}px: the frame is settled before the app starts`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.addInitScript(() => {
      localStorage.setItem('cu_theme', 'light')
      localStorage.setItem('bankos_cards_v1', JSON.stringify(['itau_credit']))
    })
    await mockApis(page)

    // El JavaScript de la app queda retenido: lo que se ve es el HTML del servidor más lo que
    // decidió el script pre-pintado del <head>.
    let release!: () => void
    const gate = new Promise<void>(resolve => (release = resolve))
    await page.route('**/_nuxt/**/*.js', async route => {
      await gate
      await route.continue()
    })
    await page.route('**/_nuxt/*.js', async route => {
      await gate
      await route.continue()
    })

    await page.goto(PATH, { waitUntil: 'commit' })
    await expect(page.locator('html')).toHaveAttribute('data-cu-bankos-cards', '')
    await expect(page.locator('.results-boot')).toBeVisible()
    await expect(page.locator('.results-empty')).toBeHidden()
    // En un teléfono el selector ya está plegado; en escritorio queda abierto.
    const pickerBody = page.locator('#tus-tarjetas .v-expansion-panel-text')
    if (width < 960) await expect(pickerBody).toBeHidden()
    else await expect(pickerBody).toBeVisible()
    if (SHOTS) {
      await page.screenshot({ path: test.info().outputPath(`boot-${width}-before.png`) })
    }

    release()
    // Montada: la marca se va, el esqueleto también, y los resultados ocupan su lugar.
    await expect(page.locator('html')).not.toHaveAttribute('data-cu-bankos-cards', '', {
      timeout: 60_000,
    })
    await expect(page.locator('.results-boot')).toHaveCount(0)
    await expect(page.locator('.results-empty')).toHaveCount(0)
    await expect(page.locator('#resultados-descuentos')).toBeAttached()
    if (width < 960) await expect(pickerBody).toBeHidden()
    expect(await noSidewaysScroll(page)).toBe(false)
    if (SHOTS) {
      await page.waitForTimeout(1500)
      await page.screenshot({ path: test.info().outputPath(`boot-${width}-after.png`) })
    }
  })
}
