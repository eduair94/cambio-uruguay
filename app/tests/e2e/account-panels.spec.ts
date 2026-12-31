import { expect, test, type Page } from '@playwright/test'

// «Mi cuenta» con respuestas simuladas: las cuatro pestañas, el borrado con «Deshacer» y lo que
// pasa cuando el servidor no borra. Con `TABLE_AUDIT_SHOTS=1` guarda capturas en los dos temas.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const now = '2026-11-21T12:00:00.000Z'

const searchAlert = (extra: Record<string, unknown>) => ({
  kind: 'rental-search',
  name: '',
  filters: {},
  channels: { email: true, push: false },
  frequency: 'hourly',
  priceDrops: false,
  filtersOutdated: false,
  active: true,
  locale: 'es',
  createdAt: now,
  updatedAt: now,
  lastNotifiedAt: null,
  searchUrl: '/alquileres-uruguay',
  ...extra,
})
const SEARCHES = [
  searchAlert({
    id: 'a1',
    priceDrops: true,
    filters: {
      department: 'Montevideo',
      neighborhoods: 'Pocitos,Parque Batlle',
      monthlyMax: '35000',
      bedrooms: '2',
      parking: '1',
    },
  }),
  searchAlert({
    id: 'a2',
    kind: 'car-search',
    active: false,
    filters: { brand: 'Volkswagen' },
    lastNotifiedAt: now,
  }),
  searchAlert({ id: 'a3', kind: 'sale-search', filtersOutdated: true }),
]
const RATES = [
  {
    _id: 'r1',
    currency: 'USD',
    kind: 'bestBuy',
    op: '>=',
    target: 41,
    active: true,
    channels: { email: true, push: false, telegram: false },
  },
  {
    _id: 'r2',
    currency: 'BRL',
    kind: 'bestSell',
    op: '<',
    target: 7.5,
    active: true,
    channels: { email: false, push: false, telegram: false },
  },
]
const SAVED = [
  {
    _id: 's1',
    title: 'US$ 500 a pesos',
    createdAt: now,
    snapshot: {
      rates: [
        { label: 'Compra', currency: 'USD', rateKind: 'bestBuy', value: 39.4 },
        { label: 'Venta', currency: 'USD', rateKind: 'bestSell', value: 41.8 },
      ],
    },
  },
]
const KEYS = [
  {
    id: 'k1',
    prefix: 'cu_4f2a',
    label: 'Pantalla del local',
    ownerUid: 'u',
    ownerEmail: null,
    company: 'Prueba',
    useCase: 'Mostrar la pizarra',
    website: null,
    plan: 'free',
    limits: null,
    status: 'active',
    createdAt: now,
    revokedAt: null,
    lastUsedAt: null,
  },
]

const APPS = [
  {
    id: 'g1',
    name: 'Asistente de prueba',
    destination: { kind: 'web', label: 'asistente.example', known: false },
    scopes: ['account:read', 'account:write'],
    createdAt: now,
    lastUsedAt: now,
  },
]

async function open(page: Page, tab: string, theme = 'dark') {
  await page.context().addCookies(
    ['127.0.0.1', 'localhost'].map(domain => ({
      name: 'cu_consent',
      value: 'denied',
      domain,
      path: '/',
    }))
  )
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  const state = { failDelete: false, deletes: [] as string[] }
  const replies: Record<string, unknown> = {
    '/api/me/rental-alerts': {
      items: SEARCHES,
      limit: 20,
      capabilities: {
        accountEligible: true,
        emailVerified: true,
        emailAvailable: true,
        pushAvailable: true,
      },
    },
    '/api/me/alerts': RATES,
    '/api/me/saved': SAVED,
    '/api/me/favorites': [
      { type: 'currency', key: 'USD', label: '' },
      { type: 'casa', key: 'cambio_18', label: 'Cambio 18' },
    ],
    '/api/me/telegram/status': { linked: true },
    '/api/me/newsletter': { email: true, telegram: false, telegramLinked: true },
    '/api/me/connected-apps': APPS,
    '/api/me/api-keys': { keys: KEYS, usage: null },
  }
  await page.route('**/api/me/**', route => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'DELETE') {
      state.deletes.push(path)
      return state.failDelete
        ? route.fulfill({ status: 503, json: {} })
        : route.fulfill({ json: { ok: true } })
    }
    return path in replies
      ? route.fulfill({ json: replies[path] })
      : route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/acerca', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() =>
    Boolean((document.getElementById('__nuxt') as any)?.__vue_app__?.config.globalProperties.$pinia)
  )
  await page.evaluate(async tab => {
    const globals = (document.getElementById('__nuxt') as any).__vue_app__.config.globalProperties
    const auth = globals.$pinia._s.get('auth')
    auth.setUser({
      uid: 'ui-account-test',
      email: 'test@example.invalid',
      emailVerified: true,
      isAnonymous: false,
      providerData: [{ providerId: 'password' }],
    })
    auth.getToken = async () => 'intercepted-ui-test-token'
    auth.refreshUser = async () => {}
    await globals.$router.push(`/cuenta?tab=${tab}`)
  }, tab)
  await expect(page.getByRole('heading', { name: 'Mi cuenta', level: 1 })).toBeVisible()
  return state
}

/** Lo que aprobó el dueño: pies de celdas iguales, nada desliza, todo objetivo de dedo de 44 px. */
async function measure(page: Page) {
  return await page.evaluate(() => {
    const problems: string[] = []
    const tabs = [...document.querySelectorAll('.cuenta-tabs .v-tab')]
    if (tabs.length !== 4 || tabs.some(tab => tab.getBoundingClientRect().right > innerWidth))
      problems.push('una pestaña fuera de pantalla')
    const size = (el: Element) => el.getBoundingClientRect()
    if (document.documentElement.scrollWidth > innerWidth) problems.push('la página desliza')
    for (const foot of document.querySelectorAll('.record-card__foot')) {
      const cells = [...foot.children].map(size)
      if (cells.some(c => c.height < 48)) problems.push('pie bajo')
      if (innerWidth < 420 && Math.max(...cells.map(c => c.width)) - cells[0]!.width > 1)
        problems.push(`pie desparejo: ${cells.map(c => Math.round(c.width)).join(', ')}`)
    }
    for (const label of document.querySelectorAll('.record-card__foot .v-btn__content'))
      if (label.scrollWidth > label.clientWidth + 1)
        problems.push(`cortado: ${label.textContent?.trim()}`)
    for (const can of document.querySelectorAll('.cu-remove'))
      if (size(can).width < 44 || size(can).height < 44) problems.push('tacho chico')
    return problems
  })
}

for (const tab of ['alerts', 'saved', 'favorites', 'api']) {
  test(`${tab}: entra en el teléfono`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, tab)
    await page.waitForLoadState('networkidle')
    for (const width of [360, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 })
      expect(await measure(page), `a ${width} px`).toEqual([])
      if (SHOTS)
        await page.screenshot({
          path: `test-results/account/${tab}-${width}-dark.png`,
          fullPage: true,
          animations: 'disabled',
        })
    }
  })
}

test('los favoritos se ven con su nombre', async ({ page }) => {
  await open(page, 'favorites')
  await expect(page.getByText('Dólar', { exact: true })).toBeVisible()
  await expect(page.getByText('Cambio 18', { exact: true })).toBeVisible()
})

test('en claro también', async ({ page }) => {
  test.skip(!SHOTS, 'sólo capturas')
  for (const tab of ['alerts', 'saved']) {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, tab, 'light')
    await page.waitForLoadState('networkidle')
    await page.screenshot({ path: `test-results/account/${tab}-390-light.png`, fullPage: true })
  }
})

test('las alertas dicen qué siguen y en qué estado están', async ({ page }) => {
  await open(page, 'alerts')
  const cards = page.locator('.record-card')
  await expect(cards).toHaveCount(3)
  await expect(cards.nth(0)).toContainText('Activa, por correo, hasta una vez por hora')
  await expect(cards.nth(0)).toContainText('Montevideo')
  await cards
    .nth(0)
    .getByRole('button', { name: /^\+\d+ filtros$/ })
    .click()
  await expect(cards.nth(0)).toContainText('Con bajas de precio')
  await expect(cards.nth(1)).toContainText('Pausada: no te estamos avisando')
  await expect(cards.nth(2)).toContainText('Sin efecto: no te estamos avisando')
  await expect(cards.nth(2).getByRole('button', { name: 'Editar' })).toHaveCount(0)
  await expect(page.getByText('Dólar a $ 41 o más')).toBeVisible()
  await expect(page.getByText('Real a menos de $ 7,5')).toBeVisible()
  await cards
    .nth(0)
    .getByRole('button', { name: /^Eliminar alerta/ })
    .click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog.getByRole('button', { name: 'Eliminar alerta' })).toBeVisible()
  if (SHOTS) {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(500)
    await page.screenshot({ path: 'test-results/account/confirm.png' })
  }
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(cards).toHaveCount(3)
})

test('un borrado se deshace sin tocar el servidor, y si el servidor falla vuelve', async ({
  page,
}) => {
  const state = await open(page, 'saved')
  const card = page.getByRole('heading', { name: 'US$ 500 a pesos' })
  const remove = page.getByRole('button', { name: 'Quitar: US$ 500 a pesos' })
  await remove.click()
  await expect(card).toHaveCount(0)
  if (SHOTS) {
    await page.waitForTimeout(500)
    await page.screenshot({ path: 'test-results/account/undo.png' })
  }
  await page.getByTestId('account-undo').click()
  await expect(card).toBeVisible()
  expect(state.deletes).toEqual([])

  state.failDelete = true
  await remove.click()
  await expect(page.getByText('No pudimos eliminarlo')).toBeVisible({ timeout: 15000 })
  await expect(card).toBeVisible()
  expect(state.deletes).toEqual(['/api/me/saved/s1'])
})

test('quitarle el acceso a una aplicación pide confirmar', async ({ page }) => {
  const state = await open(page, 'api')
  const section = page.locator('#aplicaciones')
  await expect(section.getByText('Asistente de prueba')).toBeVisible()
  await expect(section.getByText('Ve y cambia')).toBeVisible()
  await section.getByRole('button', { name: 'Quitar acceso' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Quitar acceso' }).click()
  await expect.poll(() => state.deletes).toEqual(['/api/me/connected-apps/g1'])
})
