import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * «Estimarlo» de /calculadora-de-patente-uruguay encadena tres pedidos: marcas → modelos de la
 * marca → años del modelo. Hasta el 16/12/2026 ningún campo decía que estaba cargando: el siguiente
 * quedaba deshabilitado sin aviso, y en Clarity (sesión js1i84, 15/12) una persona lo tocaba una y
 * otra vez después de elegir la marca. Además, mientras llegaba la lista nueva, Modelo seguía
 * ofreciendo los modelos de la marca ANTERIOR.
 */
const page = readFileSync(
  join(__dirname, '..', '..', 'pages', 'calculadora-de-patente-uruguay.vue'),
  'utf8'
)
const estimateTemplate = page.slice(
  page.indexOf('<template v-else>'),
  page.indexOf('</template>', page.indexOf('<template v-else>'))
)

function fieldFor(model: string): string {
  const start = estimateTemplate.indexOf(`v-model="${model}"`)
  expect(start, `no encuentro el campo ${model}`).toBeGreaterThan(-1)
  return estimateTemplate.slice(start, estimateTemplate.indexOf('/>', start))
}

describe('calculadora de patente: «Estimarlo» avisa que está cargando', () => {
  it.each([
    ['marketBrand', 'brandsLoading'],
    ['marketModel', 'modelsLoading'],
    ['marketYear', 'marketLoading'],
  ])('%s muestra la barra y el rótulo de carga', (model, flag) => {
    const field = fieldFor(model)
    expect(field).toContain(`:loading="${flag}"`)
    expect(field).toMatch(new RegExp(`:label="${flag} \\? 'Cargando`))
  })

  it('cada bandera sale del estado de su propio pedido', () => {
    expect(page).toMatch(/brandsLoading = computed\(\(\) => brandsStatus\.value === 'pending'\)/)
    expect(page).toMatch(/modelsLoading = computed\(\(\) => modelsStatus\.value === 'pending'\)/)
    expect(page).toMatch(/marketLoading = computed\(\(\) => marketStatus\.value === 'pending'\)/)
  })

  it('mientras carga no ofrece los modelos ni los años de la elección anterior', () => {
    expect(page).toMatch(/modelItems = computed\(\(\) =>\s*\(modelsLoading\.value \? \[\]/)
    expect(page).toMatch(/market = computed\(\(\) => \(marketLoading\.value \? null/)
  })
})
