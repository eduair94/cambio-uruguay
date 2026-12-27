import { mkdirSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

// «Horrible contraste» and «doble línea entre cards colapsables» (the owner, 2026-12-27): the muted
// text passed WCAG AA (4.5:1) and was still hard to read on a phone, so the bar here is 7:1.
const setup = async (page: Page, path: string, theme: 'light' | 'dark') => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
  const response = await page.goto(path, { waitUntil: 'load' })
  expect(response?.status()).toBe(200)
  await expect(page.locator(`.v-application.v-theme--${theme}`)).toBeVisible()
  await page.waitForTimeout(2000)
}

const shot = async (page: Page, name: string) => {
  if (process.env.TABLE_AUDIT_SHOTS !== '1') return
  mkdirSync('test-results/shots', { recursive: true })
  await page.screenshot({ path: `test-results/shots/ink_${name}.png` })
}

/** The lowest contrast between the text of each element and the backgrounds painted under it. */
const lowestContrast = async (page: Page, selector: string) => {
  expect(await page.locator(selector).count(), selector).toBeGreaterThan(0)
  return page.locator(selector).evaluateAll(elements => {
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const paint = (colors: string[]) => {
      context.clearRect(0, 0, 1, 1)
      for (const color of colors) {
        context.fillStyle = color
        context.fillRect(0, 0, 1, 1)
      }
      const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map(value => {
        const part = value / 255
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
    }
    return Math.min(
      ...elements.map(element => {
        const layers: string[] = []
        for (let node: Element | null = element; node; node = node.parentElement)
          layers.unshift(getComputedStyle(node).backgroundColor)
        const back = paint(layers)
        const ink = paint([...layers, getComputedStyle(element).color])
        return (Math.max(back, ink) + 0.05) / (Math.min(back, ink) + 0.05)
      })
    )
  })
}

for (const theme of ['light', 'dark'] as const) {
  test(`muted text reads well on the import cards (${theme})`, async ({ page }) => {
    await setup(page, '/importar/celulares-y-radiofrecuencia', theme)
    expect(await lowestContrast(page, '.regime-detail')).toBeGreaterThan(7)
    await page.locator('.regime-detail').first().scrollIntoViewIfNeeded()
    await shot(page, `importar_${theme}`)
  })

  test(`two folded questions share one line (${theme})`, async ({ page }) => {
    await setup(page, '/preguntas-frecuentes-aduana-uruguay', theme)
    const list = page.locator('.faq-panels').first()
    expect(await lowestContrast(page, '.faq-question p')).toBeGreaterThan(7)
    const lines = await list.locator('> .v-expansion-panel').evaluateAll(panels =>
      panels.slice(1).map((panel, i) => {
        const above = getComputedStyle(panels[i]!)
        const below = getComputedStyle(panel)
        return Number.parseFloat(above.borderBottomWidth) + Number.parseFloat(below.borderTopWidth)
      })
    )
    expect(lines.length).toBeGreaterThan(1)
    expect(Math.max(...lines)).toBeLessThanOrEqual(1)
    await list.scrollIntoViewIfNeeded()
    await shot(page, `preguntas_${theme}`)
    // Open, the card stands alone with its four sides.
    await list.locator('.v-expansion-panel-title').nth(1).click()
    await page.waitForTimeout(500)
    const open = list.locator('.v-expansion-panel--active')
    await expect(open).toHaveCSS('border-top-width', '1px')
    await expect(open.locator('+ .v-expansion-panel')).toHaveCSS('border-top-width', '1px')
    await shot(page, `preguntas_abierta_${theme}`)
  })
}
