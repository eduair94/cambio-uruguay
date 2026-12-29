import { mkdirSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

// The notice for readers who block the ads and the way from it to a paid card, with nothing real
// behind it: the ad script is refused, the offer, the order and the card form are answered here.
// docs/app/APOYO_BLOQUEADOR.md

const GUIDE = '/guias/aumento-de-jubilaciones-uruguay'
const ORDER = 'e'.repeat(24)
const paidOrder = {
  provider: 'mercadopago',
  currency: 'UYU',
  amount: 199,
  period: 'once',
  plan: 'lector',
  founder: true,
  months: 24,
}
const json = (body: unknown) => ({ contentType: 'application/json', body: JSON.stringify(body) })

/** What the page asks of Mercado Pago's library: a form that sends a token when it is submitted. */
const FAKE_SDK = `window.MercadoPago = class {
  bricks() {
    return { create: async (name, id, settings) => {
      const button = document.createElement('button')
      button.textContent = settings.customization.visual.texts.formSubmit
      button.onclick = () => settings.callbacks.onSubmit({
        token: 'a'.repeat(32), payment_method_id: 'visa', payer: { email: 'persona@example.org' },
      }).catch(() => {})
      document.getElementById(id).append(button)
      settings.callbacks.onReady()
      return { unmount() { button.remove() } }
    } }
  }
}`

interface Options {
  arm: 'a' | 'b'
  width?: number
  theme?: 'light' | 'dark'
  path?: string
  pages?: number
  blocked?: boolean
}

async function visit(page: Page, options: Options) {
  const { arm, width = 360, theme = 'light', path = GUIDE, pages = 3, blocked = true } = options
  const steps: string[] = []
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.setViewportSize({ width, height: 740 })
  await page.addInitScript(
    ([mode, seen]) => {
      if (localStorage.getItem('cu_adfree_pv') === null) localStorage.setItem('cu_adfree_pv', seen!)
      localStorage.setItem('cu_theme', mode!)
      localStorage.setItem('cu_ads_automation', '1')
    },
    [theme, String(pages)] as const
  )
  await page.route(/googlesyndication\.com|doubleclick\.net|googletagmanager\.com/, route =>
    blocked
      ? route.abort('blockedbyclient')
      : route.fulfill({ contentType: 'text/javascript', body: '' })
  )
  await page.route('**/api/ad-free/founders', route =>
    route.fulfill(
      json({
        open: true,
        spots: 100,
        taken: 3,
        left: 97,
        daysLeft: 20,
        endsAt: '2027-02-01T02:59:59.000Z',
        lastJoinedAt: null,
      })
    )
  )
  await page.route('**/api/apoyo/paso', route => {
    steps.push(`${route.request().postDataJSON().p}:${route.request().postDataJSON().b}`)
    return route.fulfill({ status: 204 })
  })
  await page.route('https://sdk.mercadopago.com/**', route =>
    route.fulfill({ contentType: 'text/javascript', body: FAKE_SDK })
  )
  // The build of the tests has no payment credentials and no ads: the page is told it has them.
  await page.route(
    url => url.pathname === path,
    async route => {
      const response = await route.fetch()
      const html = await response.text()
      const told = html
        .replace(/adsensePubId:"[^"]*"/, 'adsensePubId:"ca-pub-0000000000000000"')
        .replace(/mercadopago:(?:false|true)/, 'mercadopago:true')
        .replace(/mercadopagoPublicKey:"[^"]*"/, 'mercadopagoPublicKey:"TEST-e2e"')
        .replace(/<html/, `<html data-ab-apoyo="${arm}"`)
      expect(told).toContain('mercadopagoPublicKey:"TEST-e2e"')
      expect(told).toContain('adsensePubId:"ca-pub-0000000000000000"')
      return route.fulfill({ response, body: told })
    }
  )
  const response = await page.goto(path, { waitUntil: 'load' })
  expect(response?.status()).toBe(200)
  const cookies = page.getByRole('dialog', { name: /cookies/i })
  if (await cookies.isVisible().catch(() => false)) {
    await cookies.getByRole('button').first().click()
  }
  return { steps, errors, notice: page.getByTestId('apoyo') }
}

const shot = async (page: Page, name: string) => {
  if (process.env.TABLE_AUDIT_SHOTS !== '1') return
  mkdirSync('test-results/shots', { recursive: true })
  await page.waitForTimeout(500)
  await page.screenshot({ path: `test-results/shots/apoyo_${name}.png` })
}

/** How much the page jumped by itself, as Chrome counts it (0.1 is good, over 0.25 is poor). */
const countShifts = () => {
  const scope = window as unknown as { __shift: number }
  scope.__shift = 0
  new PerformanceObserver(list => {
    for (const entry of list.getEntries() as unknown as {
      value: number
      hadRecentInput: boolean
    }[])
      if (!entry.hadRecentInput) scope.__shift += entry.value
  }).observe({ type: 'layout-shift', buffered: true })
}

// A reader's language: with another one the ad script, and so the notice, waits for a gesture
// (utils/unattendedLanding.ts).
test.use({ locale: 'es-UY' })

test.beforeEach(async ({ context, baseURL }) => {
  const domain = new URL(baseURL!).hostname
  await context.addCookies([{ name: 'cu_consent', value: 'denied', domain, path: '/' }])
})

for (const arm of ['a', 'b'] as const)
  for (const theme of ['light', 'dark'] as const)
    for (const width of [360, 1280])
      test(`the notice fits and closes for good (${arm}, ${theme}, ${width})`, async ({ page }) => {
        const { steps, errors, notice } = await visit(page, { arm, theme, width })
        await expect(notice).toBeVisible({ timeout: 20_000 })
        await shot(page, `aviso_${arm}_${theme}_${width}`)
        // The dialog scales in: while it does, a 44 px button measures less.
        const box = () =>
          notice.evaluate(card => {
            const inner = [...card.querySelectorAll('button, p, h2')].map(e =>
              e.getBoundingClientRect()
            )
            const own = card.getBoundingClientRect()
            return {
              fits:
                own.left >= 0 && own.right <= window.innerWidth && own.bottom <= window.innerHeight,
              inside: inner.every(r => r.left >= own.left - 0.5 && r.right <= own.right + 0.5),
              touch: [...card.querySelectorAll('.apoyo__actions button')].every(
                b => b.getBoundingClientRect().height >= 44
              ),
            }
          })
        await expect.poll(box).toEqual({ fits: true, inside: true, touch: true })
        await notice.getByRole('button', { name: 'Ahora no' }).click()
        await expect(notice).toBeHidden()
        expect(steps).toEqual([
          `revisado:${arm}`,
          `bloquea:${arm}`,
          `visto:${arm}`,
          `cerrar:${arm}`,
        ])

        await page.reload({ waitUntil: 'load' })
        await page.waitForTimeout(8000)
        await expect(notice).toBeHidden()
        expect(errors).toEqual([])
      })

test('explains how to allow the ads', async ({ page }) => {
  const { notice, steps } = await visit(page, { arm: 'a' })
  await expect(notice).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('apoyo-allow').click()
  await expect(notice.getByRole('listitem')).toHaveCount(3)
  await shot(page, 'pasos')
  expect(steps).toContain('permitir:a')
})

test('says nothing on the first page, nor when the ads can load', async ({ page, context }) => {
  const first = await visit(page, { arm: 'a', pages: 0 })
  await page.waitForTimeout(9000)
  await expect(first.notice).toBeHidden()
  const other = await context.newPage()
  await other.goto('about:blank')
  const allowed = await visit(other, { arm: 'a', blocked: false })
  await other.waitForTimeout(9000)
  await expect(allowed.notice).toBeHidden()
  expect(allowed.steps).not.toContain('bloquea:a')
})

for (const [theme, width] of [
  ['light', 360],
  ['dark', 1280],
] as const)
  test(`from the notice to a paid card without an account (${theme}, ${width})`, async ({
    page,
  }) => {
    const { notice, steps, errors } = await visit(page, { arm: 'b', theme, width })
    const bodies: Record<string, unknown>[] = []
    await page.route('**/api/me/ad-free/checkout', route => {
      bodies.push(route.request().postDataJSON())
      return route.fulfill(json({ orderId: ORDER, claimToken: 'f'.repeat(48) }))
    })
    let tries = 0
    await page.route('**/api/me/ad-free/card', route =>
      route.fulfill(
        json(
          tries++ === 0
            ? {
                status: 'rejected',
                order: paidOrder,
                message: 'La tarjeta no tiene saldo suficiente.',
              }
            : { status: 'approved', order: paidOrder }
        )
      )
    )
    await expect(notice).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('apoyo-support').click()
    const pay = page.getByRole('button', { name: /^Pagar \$\s199$/ })
    await expect(pay).toBeVisible()
    await shot(page, `oferta_${theme}_${width}`)
    // The offer, then the card: the plans to scroll past put the form three screens down (2.224 px).
    const formTop = await page
      .getByTestId('card-payment')
      .evaluate(form => form.getBoundingClientRect().top + window.scrollY)
    expect(formTop).toBeLessThan(1000)
    await expect(page.getByTestId('plan-empresa')).toHaveCount(0)
    await pay.scrollIntoViewIfNeeded()
    await shot(page, `pago_${theme}_${width}`)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ).toBeLessThanOrEqual(0)
    await pay.click()
    await expect(page.getByText('La tarjeta no tiene saldo suficiente.')).toBeInViewport()
    await pay.click()
    await expect(page.getByText(/Falta un paso/)).toBeVisible()
    await shot(page, `pagado_${theme}_${width}`)
    expect(bodies).toEqual([
      {
        provider: 'mercadopago',
        amount: 199,
        method: 'card',
        oneTimeChoice: 'lector',
        founder: true,
        arm: 'b',
        origin: 'bloqueador',
      },
    ])
    expect(steps).toEqual(expect.arrayContaining(['apoyar:b', 'oferta:b', 'tarjeta:b']))
    expect(errors).toEqual([])
  })

for (const width of [360, 1280])
  test(`the offer keeps its place while it loads (${width})`, async ({ page }) => {
    await page.addInitScript(countShifts)
    const { errors } = await visit(page, {
      arm: 'b',
      width,
      path: '/contacto',
      pages: 0,
      blocked: false,
    })
    let arrive!: () => void
    const late = new Promise<void>(resolve => (arrive = resolve))
    await page.route('**/api/ad-free/founders', async route => {
      await late
      await route.fallback()
    })
    await page.waitForFunction(() => '__vue_app__' in document.getElementById('__nuxt')!)
    // Through the router: the server of the tests draws this page as «not available yet».
    await page.evaluate(() => {
      const root = document.getElementById('__nuxt') as unknown as {
        __vue_app__: {
          config: { globalProperties: { $router: { push: (to: string) => unknown } } }
        }
      }
      void root.__vue_app__.config.globalProperties.$router.push('/cuenta/sin-publicidad')
    })
    await expect(page.getByTestId('ad-free-founder-wait')).toBeVisible()
    await page.waitForTimeout(500)
    await page.evaluate(() => {
      ;(window as unknown as { __shift: number }).__shift = 0
    })
    arrive()
    await expect(page.getByTestId('ad-free-founder')).toBeVisible()
    await page.waitForTimeout(500)
    await shot(page, `pagina_${width}`)
    // 0.371 measured in production on 2026-12-29, when the offer pushed the plans down.
    expect(
      await page.evaluate(() => (window as unknown as { __shift: number }).__shift)
    ).toBeLessThan(0.1)
    expect(errors).toEqual([])
  })
