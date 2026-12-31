import { expect, test, type Page } from '@playwright/test'

// La página donde alguien le da a una aplicación acceso a su cuenta (docs/api/OAUTH.md), con el servidor
// simulado: qué dice, qué manda y adónde vuelve. Deja capturas en `test-results/oauth`.
const REQUEST =
  '/cuenta/autorizar?response_type=code&client_id=cuc_prueba&redirect_uri=https%3A%2F%2Fasistente.example%2Fvuelta&code_challenge=x&code_challenge_method=S256&state=abc'
const BACK = 'https://asistente.example/vuelta?code=c1&state=abc'

async function open(page: Page, { signedIn = true, known = false, width = 1280 } = {}) {
  await page.setViewportSize({ width, height: 900 })
  await page.context().addCookies(
    ['127.0.0.1', 'localhost'].map(domain => ({
      name: 'cu_consent',
      value: 'denied',
      domain,
      path: '/',
    }))
  )
  const decisions: Record<string, any>[] = []
  await page.route('**/api/oauth/request**', route =>
    route.fulfill({
      json: {
        client: 'Asistente de prueba',
        destination: { kind: 'web', label: 'asistente.example', known },
        scopes: ['account:read', 'account:write'],
      },
    })
  )
  await page.route('**/api/oauth/decision', route => {
    decisions.push(route.request().postDataJSON())
    return route.fulfill({ json: { redirectTo: BACK } })
  })
  await page.route('https://asistente.example/**', route =>
    route.fulfill({ contentType: 'text/html', body: '<h1>De vuelta</h1>' })
  )
  await page.goto('/acerca', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() =>
    Boolean((document.getElementById('__nuxt') as any)?.__vue_app__?.config.globalProperties.$pinia)
  )
  await page.evaluate(
    async ({ path, signedIn }) => {
      const globals = (document.getElementById('__nuxt') as any).__vue_app__.config.globalProperties
      const auth = globals.$pinia._s.get('auth')
      if (signedIn) {
        auth.setUser({
          uid: 'ui-oauth-test',
          email: 'test@example.invalid',
          emailVerified: true,
          isAnonymous: false,
          providerData: [{ providerId: 'password' }],
        })
        auth.getToken = async () => 'intercepted-ui-test-token'
        auth.refreshUser = async () => {}
      }
      await globals.$router.push(path)
    },
    { path: REQUEST, signedIn }
  )
  await expect(page.getByText('Asistente de prueba')).toBeVisible()
  return decisions
}

const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

for (const width of [375, 1280])
  test(`dice quién pide, adónde va y qué ve, a ${width} px`, async ({ page }) => {
    await open(page, { width })
    await expect(page.getByText('asistente.example')).toBeVisible()
    await expect(
      page.getByText('El nombre lo eligió quien la hizo', { exact: false })
    ).toBeVisible()
    await expect(page.getByText('test@example.invalid')).toBeVisible()
    expect(await fits(page)).toBe(true)
    await page.screenshot({ path: `test-results/oauth/permiso-${width}.png`, fullPage: true })
  })

test('sin sesión pide entrar y no muestra «Permitir»', async ({ page }) => {
  await open(page, { signedIn: false })
  await expect(page.getByRole('button', { name: 'Entrar a mi cuenta' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Permitir', exact: true })).toHaveCount(0)
  await page.screenshot({ path: 'test-results/oauth/sin-sesion.png', fullPage: true })
})

test('permitir sólo la lectura manda eso y vuelve a la aplicación', async ({ page }) => {
  const decisions = await open(page)
  await page.getByRole('checkbox').uncheck()
  await page.getByRole('button', { name: 'Permitir', exact: true }).click()
  await page.waitForURL(BACK)
  expect(decisions).toHaveLength(1)
  expect(decisions[0]).toMatchObject({ approve: true, allowChanges: false })
  expect(decisions[0]!.request).toMatchObject({ client_id: 'cuc_prueba', state: 'abc' })
})

test('no permitir también se lo dice a la aplicación', async ({ page }) => {
  const decisions = await open(page)
  await page.getByRole('button', { name: 'No permitir' }).click()
  await page.waitForURL(BACK)
  expect(decisions[0]).toMatchObject({ approve: false })
})

for (const width of [375, 1280])
  test(`/buscar-con-ia explica cómo conectar la cuenta, a ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/buscar-con-ia#tu-cuenta', { waitUntil: 'domcontentloaded' })
    const section = page.locator('#tu-cuenta')
    await expect(section.getByText('https://mcp.cambio-uruguay.com/mcp/cuenta')).toBeVisible()
    expect(await fits(page)).toBe(true)
    await section.screenshot({ path: `test-results/oauth/buscar-con-ia-${width}.png` })
  })
