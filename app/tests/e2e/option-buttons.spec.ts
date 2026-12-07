import { expect, test } from '@playwright/test'
import { staticRoutes } from './staticRoutes'

// Los botones de opciones (VBtnToggle) se leen y se tocan en el teléfono.
//
// VBtnToggle es una tira de alto fijo y un solo renglón. El 2026-12-03 había páginas con las
// opciones aplastadas a 19 px y otras con la última fuera de la pantalla; ninguna prueba lo veía
// porque el texto no desborda su botón, la que no alcanza es la caja. El arreglo vive en
// assets/css/legacy-vuetify.css (4a y 4b) y acá se mide el resultado a 390 px.

/** El grupo más bajo del sitio es el de densidad compacta: 36 px, 34 sin el borde que dibuje. */
const MIN_HEIGHT = 34
/** Los de formulario (`cu-btn-grid`) son objetivos de dedo. */
const MIN_GRID_HEIGHT = 44

const ROUTES = staticRoutes(/<VBtnToggle\b/)

// Cada página se mide por separado y sin estado compartido: en modo paralelo la suite partida
// (e2e.yml) reparte estas pruebas entre las particiones en vez de dejar el archivo entero en una.
test.describe.configure({ mode: 'parallel' })

test('hay páginas con botones de opciones para medir', () => {
  expect(ROUTES.length).toBeGreaterThan(30)
})

for (const route of ROUTES) {
  test(`${route}: ninguna opción aplastada ni cortada a 390 px`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(route, { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => document.fonts.ready)
    const bad = await page.evaluate(
      ([min, minGrid]) =>
        Array.from(document.querySelectorAll<HTMLElement>('.v-btn-toggle'))
          .filter(group => group.offsetWidth > 0)
          .flatMap(group => {
            const floor = group.classList.contains('cu-btn-grid') ? minGrid : min
            const problems = Array.from(group.querySelectorAll<HTMLElement>(':scope > .v-btn'))
              .filter(
                option => option.offsetHeight < floor || option.scrollWidth > option.clientWidth + 1
              )
              .map(
                option =>
                  `${(option.textContent ?? '').trim()}: ${option.offsetHeight} px de alto, texto ${option.scrollWidth} en ${option.clientWidth}`
              )
            if (group.scrollWidth > group.clientWidth + 1) {
              problems.push(`el grupo mide ${group.scrollWidth} en ${group.clientWidth}`)
            }
            return problems
          }),
      [MIN_HEIGHT, MIN_GRID_HEIGHT] as const
    )
    expect(bad).toEqual([])
  })
}

test('un botón principal apagado no conserva el azul', async ({ page }) => {
  await page.goto('/que-auto-comprar-uruguay', { waitUntil: 'domcontentloaded' })
  const button = page.getByRole('button', { name: 'Buscar mi auto' })
  await expect(button).toBeDisabled()
  const [background, primary] = await button.evaluate(el => {
    const probe = document.createElement('i')
    probe.style.color = 'rgb(var(--v-theme-primary))'
    el.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return [getComputedStyle(el).backgroundColor, color]
  })
  expect(background).not.toBe(primary)
})
