import { expect, test } from '@playwright/test'

// /historico/<casa>/<moneda>: el gráfico arriba, una serie por vez y las pestañas, con todo su
// contenido en el HTML del servidor (2026-12-03).
test.describe('historico: pestañas y series', () => {
  test.setTimeout(180_000)

  test('las tres pestañas van en el HTML del servidor', async ({ request }) => {
    const html = await (await request.get('/historico/brou/usd')).text()
    for (const marker of [
      'id="historico"',
      'data-testid="casa-how-it-works"',
      'data-testid="casa-how-branches"',
      'data-testid="history-stats"',
    ]) {
      expect(html, marker).toContain(marker)
    }
  })

  test('en el teléfono el gráfico entra en la primera pantalla', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/historico/brou/usd')
    const now = page.getByTestId('history-now')
    await expect(now).toBeVisible({ timeout: 90_000 })
    const [head, canvas] = await Promise.all([
      now.boundingBox(),
      page.locator('canvas').first().boundingBox(),
    ])
    // Desde el precio, para no depender del aviso de cookies que va arriba de todo.
    expect(canvas!.y - head!.y).toBeLessThan(300)
  })

  test('elegir eBROU cambia el precio y las cifras', async ({ page }) => {
    await page.goto('/historico/brou/usd')
    const options = page.getByTestId('history-series').getByRole('button')
    await expect(options).toHaveCount(2, { timeout: 90_000 })
    const now = page.getByTestId('history-now')
    const board = await now.textContent()
    await expect(async () => {
      await options.nth(1).click()
      await expect(options.nth(1)).toHaveAttribute('aria-pressed', 'true', { timeout: 1000 })
    }).toPass({ timeout: 60_000 })
    await expect(now).not.toHaveText(board!)
  })

  test('un ancla abre la pestaña que la contiene, y de ahí se vuelve al histórico', async ({
    page,
  }) => {
    await page.goto('/historico/brou/usd#como-cambiar-brou')
    const how = page.getByTestId('casa-how-it-works')
    await expect(how).toBeVisible({ timeout: 90_000 })
    await how.locator('a[href="#historico"]').click()
    await expect(page.locator('canvas').first()).toBeVisible()
    await expect(how).toBeHidden()
  })

  test('el BCU no tiene pestañas y Prex no tiene la de sucursales', async ({ page }) => {
    await page.goto('/historico/bcu/usd')
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 90_000 })
    await expect(page.getByRole('tab')).toHaveCount(0)
    await page.goto('/historico/prex/usd')
    await expect(page.getByRole('tab')).toHaveCount(2, { timeout: 90_000 })
  })
})
