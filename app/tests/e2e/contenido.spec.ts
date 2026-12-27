import { mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'

// The pages drawn from data (docs/app/CONTENIDO_SIN_BUILD.md) and the lists that ask the server for
// the published guides. What only a browser shows: that the client draws what the server sent, and
// that nothing slides sideways on a phone. `TABLE_AUDIT_SHOTS=1` also captures each one.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PAGES = [
  '/bono-escolar-uruguay',
  '/uruguay-abraza-asignacion-unificada',
  '/ayuda-si-te-quedas-sin-techo-uruguay',
  '/guias/costos-de-tener-auto-uruguay',
  '/guias/cuando-prescribe-una-deuda-uruguay',
  '/guias/irpf-de-alquileres-uruguay',
  '/temas',
  '/temas/comprar-y-mantener-auto-uruguay',
  '/mapa-del-sitio',
  '/buscar?q=patente',
]

test.describe('contenido publicado como datos', () => {
  test.setTimeout(120_000)

  for (const path of PAGES)
    test(`${path} se hidrata igual y entra en el teléfono`, async ({ page }) => {
      const mismatches: string[] = []
      page.on('console', message => {
        if (/hydration/i.test(message.text())) mismatches.push(message.text())
      })
      await page.setViewportSize({ width: 360, height: 800 })
      const response = await page.goto(path, { waitUntil: 'load' })
      expect(response?.status()).toBe(200)
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 60_000 })
      await page.waitForFunction(() => {
        const root = document.querySelector('#__nuxt') as
          (Element & { __vue_app__?: unknown }) | null
        return Boolean(root?.__vue_app__)
      })
      await page.waitForTimeout(1500)
      expect(mismatches).toEqual([])
      const slides = () =>
        page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(await slides()).toBeLessThanOrEqual(1)
      if (!SHOTS) return
      mkdirSync('test-results/contenido', { recursive: true })
      const name = path.replace(/\W+/g, '-').replace(/^-/, '')
      await page.screenshot({ path: `test-results/contenido/${name}-360.png`, fullPage: true })
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.screenshot({ path: `test-results/contenido/${name}-1280.png`, fullPage: true })
    })
})
