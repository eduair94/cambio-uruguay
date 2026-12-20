import { expect, test } from '@playwright/test'

test.setTimeout(120_000)

test('choose cards here, keep them on reload, and refresh benefits without another GPS request', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const cardRequests: string[] = []
  await page.addInitScript(() => {
    let calls = 0
    Object.defineProperty(window, '__nearbyGpsCalls', { get: () => calls })
    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition(success: PositionCallback) {
          calls += 1
          success({ coords: { latitude: -34.9, longitude: -56.16 } } as GeolocationPosition)
        },
      },
    })
  })
  await page.route('**/api/bankos/cerca?**', async route => {
    const cards = new URL(route.request().url()).searchParams.get('cards') || ''
    cardRequests.push(cards)
    await route.fulfill({
      json: {
        found: 1,
        brands: [
          {
            brandId: 'nearby-fixture',
            name: 'Comercio de prueba',
            distanceM: 12,
            locations: 1,
            categories: [],
            yours: cards.includes('itau_debit')
              ? [
                  {
                    bankId: 'itau',
                    bankName: 'Itaú',
                    color: '#EC7000',
                    credit: null,
                    debit: 'Beneficio con débito',
                    days: null,
                    kinds: ['debit'],
                  },
                ]
              : [],
            others: [{ bankId: 'itau', bankName: 'Itaú' }],
          },
        ],
      },
    })
  })

  await page.goto('/descuentos-con-tarjeta-uruguay/cerca-de-mi')
  const debit = page.getByRole('button', { name: 'Itaú Débito', exact: true })
  // The first interaction can reach SSR before hydration. Retry only while still unselected.
  await expect(async () => {
    if ((await debit.getAttribute('aria-pressed')) !== 'true') await debit.click()
    await expect(debit).toHaveAttribute('aria-pressed', 'true')
  }).toPass({ timeout: 45_000 })
  await expect(page).toHaveURL(/\/descuentos-con-tarjeta-uruguay\/cerca-de-mi$/)
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('bankos_cards_v1') || '[]')))
    .toEqual(['itau_debit'])
  expect(cardRequests).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(
    false
  )
  await page
    .locator('.nearby')
    .screenshot({ path: test.info().outputPath('nearby-cards-mobile.png') })

  await page.reload()
  const picker = page.locator('.cards-picker')
  const pickerTitle = picker.locator('.v-expansion-panel-title')
  await expect(pickerTitle).toHaveText('Tus tarjetas (1)')
  await expect(pickerTitle).toHaveAttribute('aria-expanded', 'false')
  await page.getByRole('button', { name: 'Ver si tengo descuento acá', exact: true }).click()
  await expect(page.getByText('Sí, con tu Itaú débito', { exact: true })).toBeVisible()
  expect(cardRequests).toEqual(['itau_debit'])

  await pickerTitle.click()
  const credit = page.getByRole('button', { name: 'BROU Crédito', exact: true })
  await credit.focus()
  await page.keyboard.press('Space')
  await expect(credit).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => cardRequests.at(-1)).toBe('brou_credit,itau_debit')

  await debit.click()
  await expect(
    page.getByText('Con tus tarjetas no. Acá descuenta Itaú', { exact: true })
  ).toBeVisible()
  expect(cardRequests.at(-1)).toBe('brou_credit')
  expect(await page.evaluate(() => (window as any).__nearbyGpsCalls)).toBe(1)

  await page.getByRole('button', { name: 'Quitar todas', exact: true }).click()
  await expect(pickerTitle).toHaveText('Elegí tus tarjetas')
  await expect(pickerTitle).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('Comercio de prueba', { exact: true })).not.toBeVisible()
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('bankos_cards_v1') || '[]')))
    .toEqual([])
})

for (const theme of ['light', 'dark'] as const) {
  test(`${theme}: the walking alert queries again after 40 m and announces only what is new`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const requests: number[] = []
    await page.addInitScript(t => {
      localStorage.setItem('cu_theme', t)
      localStorage.setItem('bankos_cards_v1', '["itau_debit"]')
      localStorage.removeItem('bankos_nearby_alerted_v1')
      const w = window as any
      w.__watchCleared = false
      // Sin permiso de notificaciones: el aviso tiene que llegar igual, en la página.
      w.Notification = { permission: 'denied', requestPermission: async () => 'denied' }
      const at = (lat: number, lng: number, timestamp = Date.now()) =>
        ({ coords: { latitude: lat, longitude: lng, accuracy: 8 }, timestamp }) as any
      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition(success: PositionCallback) {
            success(at(-34.9, -56.16))
          },
          watchPosition(success: PositionCallback) {
            w.__move = (lat: number, lng: number, afterMs: number) =>
              success(at(lat, lng, Date.now() + afterMs))
            return 7
          },
          clearWatch() {
            w.__watchCleared = true
          },
        },
      })
    }, theme)
    const offer = {
      bankId: 'itau',
      bankName: 'Itaú',
      color: '#EC7000',
      credit: null,
      debit: 'Beneficio con débito',
      days: null,
      kinds: ['debit'],
    }
    const brand = (brandId: string, name: string, distanceM: number) => ({
      brandId,
      name,
      distanceM,
      locations: 1,
      categories: [],
      yours: [offer],
      others: [],
    })
    await page.route('**/api/bankos/cerca?**', async route => {
      const lat = Number(new URL(route.request().url()).searchParams.get('lat'))
      requests.push(lat)
      const brands = [brand('first', 'Comercio de prueba', 12)]
      // ~110 m al norte del punto de partida aparece otro comercio.
      if (lat > -34.8995) brands.push(brand('second', 'Panadería nueva', 8))
      await route.fulfill({ json: { found: brands.length, brands } })
    })

    await page.goto('/descuentos-con-tarjeta-uruguay/cerca-de-mi')
    const locate = page.getByRole('button', { name: 'Ver si tengo descuento acá', exact: true })
    await expect(async () => {
      await locate.click({ timeout: 2_000 })
      await expect(page.getByText('Comercio de prueba', { exact: true })).toBeVisible({
        timeout: 2_000,
      })
    }).toPass({ timeout: 45_000 })
    expect(requests).toHaveLength(1)

    const toggle = page.getByLabel('Avisame mientras camino')
    await toggle.click()
    await expect(toggle).toBeChecked()
    await expect(page.locator('.watch-card')).toContainText('Prendido: cuando pases')

    // 20 m no alcanza para otra consulta.
    await page.evaluate(() => (window as any).__move(-34.89982, -56.16, 20_000))
    await page.waitForTimeout(300)
    expect(requests).toHaveLength(1)

    // 110 m sí: consulta, y avisa sólo lo nuevo (lo que ya estaba en pantalla no es novedad).
    await page.evaluate(() => (window as any).__move(-34.899, -56.16, 40_000))
    const snackbar = page.locator('.v-snackbar')
    await expect(snackbar).toContainText('Tenés descuento en Panadería nueva, a 8 m')
    await expect(snackbar).not.toContainText('Comercio de prueba')
    expect(requests).toHaveLength(2)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    ).toBe(false)
    if (process.env.TABLE_AUDIT_SHOTS === '1') {
      await page.waitForTimeout(400)
      await page.screenshot({ path: test.info().outputPath(`nearby-walk-alert-${theme}.png`) })
    }
    await snackbar.getByRole('button', { name: 'Cerrar' }).click()
    await expect(snackbar).toBeHidden()

    // Otros 110 m con los mismos comercios: consulta, pero no vuelve a avisar en el día.
    await page.evaluate(() => (window as any).__move(-34.898, -56.16, 60_000))
    await expect.poll(() => requests.length).toBe(3)
    await page.waitForTimeout(500)
    await expect(snackbar).toBeHidden()

    await toggle.click()
    await expect(toggle).not.toBeChecked()
    expect(await page.evaluate(() => (window as any).__watchCleared)).toBe(true)
  })
}
