import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * «Estimarlo» de /calculadora-de-patente-uruguay: un modelo con pocos avisos no tiene foto de
 * mercado (`/api/cars/market/mitsubishi-triton` contesta 404 el 18/12/2026, igual que L200 Triton,
 * Eclipse Cross o Grandis), así que el campo Año quedaba deshabilitado y el panel seguía diciendo
 * «Elegí marca, modelo y año». En Clarity (33ywfa/80nesz, 16/12) una persona elige Mitsubishi
 * Triton y toca «Tipo de vehículo» y ese texto con furor hasta pasarse a «Sé el valor».
 */
const page = readFileSync(
  join(__dirname, '..', '..', 'pages', 'calculadora-de-patente-uruguay.vue'),
  'utf8'
)
const estimateTemplate = page.slice(
  page.indexOf('<template v-else>'),
  page.indexOf('</template>', page.indexOf('<template v-else>'))
)

describe('calculadora de patente: modelo sin avisos suficientes', () => {
  it('«sin datos» = modelo elegido, ya leído y sin ningún año para elegir', () => {
    expect(page).toMatch(
      /marketMissing = computed\(\s*\(\) => Boolean\(marketModel\.value\) && !marketLoading\.value && !yearItems\.value\.length\s*\)/
    )
  })

  it('debajo del año lo dice y ofrece poner el valor a mano', () => {
    const year = estimateTemplate.indexOf('v-model="marketYear"')
    const notice = estimateTemplate.indexOf('data-testid="patente-no-market"')
    expect(year).toBeGreaterThan(-1)
    expect(notice).toBeGreaterThan(year)
    const alert = estimateTemplate.slice(
      estimateTemplate.lastIndexOf('<VAlert', notice),
      estimateTemplate.indexOf('</VAlert>', notice)
    )
    expect(alert).toContain('v-if="marketMissing"')
    expect(alert).toContain(`@click="mode = 'valor'"`)
  })

  it('el campo Año y el panel del resultado dejan de pedir un año que no hay', () => {
    expect(estimateTemplate).toMatch(/marketMissing \? 'Año \(sin datos\)'/)
    expect(page).toMatch(/\? marketMissing\s*\? 'Ese modelo no tiene avisos suficientes/)
  })
})
