import { describe, expect, it } from 'vitest'
import {
  INCUBATORS_FROM_IDEA,
  INCUBATORS_WITH_PRODUCT,
  OPEN_INCUBATORS,
  STARTUP_FUNDS,
  STARTUP_INCUBATORS_PAGE,
} from '../../utils/startupIncubators'

const ALL = [...INCUBATORS_FROM_IDEA, ...INCUBATORS_WITH_PRODUCT]

describe('/incubadoras-de-empresas-uruguay', () => {
  it('la descripción dice cuántas reciben proyectos y el fondo más grande', () => {
    expect(OPEN_INCUBATORS).toHaveLength(6)
    expect(STARTUP_INCUBATORS_PAGE.description).toMatch(/^Seis incubadoras/)
    const largest = Math.max(...STARTUP_FUNDS.map(fund => Number(fund.amount.replace(/\D/g, ''))))
    expect(STARTUP_INCUBATORS_PAGE.description).toContain(`$ ${largest.toLocaleString('es-UY')}`)
  })

  it('cada una tiene su dirección para postular', () => {
    expect(new Set(ALL.map(incubator => incubator.id)).size).toBe(ALL.length)
    for (const { applyUrl } of ALL) expect(applyUrl).toMatch(/^https:/)
  })

  it('no manda a nadie a la página de Khem, que estaba tomada por spam', () => {
    expect(JSON.stringify([ALL, STARTUP_INCUBATORS_PAGE])).not.toContain('khem.org.uy')
  })
})
