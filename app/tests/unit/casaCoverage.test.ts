import { describe, expect, it } from 'vitest'

import {
  CAPITAL_DEPT_KEY,
  URUGUAY_DEPARTMENTS,
  casaCoverage,
  coverageTotals,
  deptCoverage,
  listInSpanish,
} from '../../utils/casaCoverage'
import type { BranchPage } from '../../utils/branches'

/**
 * La cobertura territorial del registro de sucursales.
 *
 * Lo que estas pruebas cuidan es lo que la página AFIRMA, y cada afirmación tiene un modo de
 * fallar propio:
 *
 *  - el orden del ranking (alcance antes que volumen): si fuera por mostradores, una entidad con
 *    todo en Montevideo encabezaría una página que se llama «en el interior»;
 *  - `capitalOnly`, que es el número del titular: un solo mostrador en Canelones ya lo apaga;
 *  - la grafía del departamento, que en el registro llega en mayúsculas y con y sin tilde
 *    (`PAYSANDU` y `PAYSANDÚ` son la MISMA fila del cuadro, y contarlas dos veces inventaría un
 *    departamento);
 *  - y que un conteo nunca salga de la cantidad de filas, que es el error que hace que una tabla
 *    diga 19 departamentos cuando leyó 18.
 */
const branch = (origin: string, dept: string, extra: Partial<BranchPage> = {}): BranchPage =>
  ({
    origin,
    id: `${origin}-${dept}-${extra.address ?? ''}`,
    name: 'Sucursal',
    dept,
    locality: '',
    address: 'Calle 1234',
    phone: '',
    hours: '',
    lat: 0,
    lng: 0,
    mapUrl: '',
    slug: `${origin}-${dept}`.toLowerCase(),
    casaName: origin.toUpperCase(),
    deptLabel: dept,
    addressLabel: 'Calle 1234',
    phoneLabel: '',
    hoursLabel: '',
    hasTrustedCoordinate: false,
    ...extra,
  }) as BranchPage

describe('el ranking ordena por alcance y no por volumen', () => {
  const branches = [
    // Diez mostradores, todos en la capital.
    ...Array.from({ length: 10 }, (_, i) =>
      branch('grande', 'MONTEVIDEO', { address: `Capital ${i}` })
    ),
    // Tres mostradores, tres departamentos.
    branch('chica', 'MONTEVIDEO'),
    branch('chica', 'RIVERA'),
    branch('chica', 'SALTO'),
  ]

  it('la de tres departamentos va antes que la de diez mostradores', () => {
    const rank = casaCoverage(branches)
    expect(rank.map(casa => casa.origin)).toEqual(['chica', 'grande'])
    expect(rank[0]!.departments).toBe(3)
    expect(rank[1]!.counters).toBe(10)
  })

  it('a igual alcance manda la cantidad de mostradores', () => {
    const rank = casaCoverage([
      branch('una', 'SALTO'),
      branch('otra', 'SALTO'),
      branch('otra', 'SALTO', { address: 'Calle 5678' }),
    ])
    expect(rank.map(casa => casa.origin)).toEqual(['otra', 'una'])
  })

  it('un solo mostrador fuera de Montevideo apaga `capitalOnly`', () => {
    const [grande, chica] = [
      casaCoverage(branches).find(casa => casa.origin === 'grande')!,
      casaCoverage(branches).find(casa => casa.origin === 'chica')!,
    ]
    expect(grande.capitalOnly).toBe(true)
    expect(grande.interiorCounters).toBe(0)
    expect(chica.capitalOnly).toBe(false)
    expect(chica.interiorCounters).toBe(2)
  })

  it('toma el nombre de `localData` y cae al de la sucursal cuando no está', () => {
    const rank = casaCoverage([branch('brou', 'SALTO'), branch('otra', 'SALTO')], {
      brou: { name: 'BROU (Banco República)' },
    })
    expect(rank.find(casa => casa.origin === 'brou')!.name).toBe('BROU (Banco República)')
    expect(rank.find(casa => casa.origin === 'otra')!.name).toBe('OTRA')
  })
})

describe('el departamento es una sola fila, escriba el registro como escriba', () => {
  const mixed = [
    branch('una', 'PAYSANDU'),
    branch('una', 'PAYSANDÚ', { address: 'Calle 5678' }),
    branch('otra', 'paysandu'),
    branch('una', 'RIO NEGRO'),
  ]

  it('las tres grafías de Paysandú son un departamento con tres mostradores', () => {
    const depts = deptCoverage(mixed)
    const paysandu = depts.find(dept => dept.key === 'paysandu')!
    expect(paysandu.counters).toBe(3)
    expect(paysandu.casas).toBe(2)
    expect(paysandu.label).toBe('Paysandú')
    expect(depts).toHaveLength(2)
  })

  it('y para la casa cuentan como uno solo', () => {
    expect(casaCoverage(mixed).find(casa => casa.origin === 'una')!.departments).toBe(2)
  })

  it('el nombre del departamento lleva su tilde y el slug es el de `/dolar/<slug>`', () => {
    const rioNegro = deptCoverage(mixed).find(dept => dept.key === 'rio negro')!
    expect(rioNegro.label).toBe('Río Negro')
    expect(rioNegro.slug).toBe('rio-negro')
  })

  it('una fila sin departamento legible no entra en ninguna de las dos tablas', () => {
    const branches = [branch('una', 'SALTO'), branch('una', '   ')]
    expect(deptCoverage(branches)).toHaveLength(1)
    expect(casaCoverage(branches)[0]!.counters).toBe(1)
  })
})

describe('el resumen no inventa ni un mostrador ni un departamento', () => {
  const branches = [
    branch('nacional', 'MONTEVIDEO'),
    branch('nacional', 'SALTO'),
    branch('nacional', 'RIVERA'),
    branch('capitalina', 'MONTEVIDEO'),
    branch('capitalina', 'MONTEVIDEO', { address: 'Calle 5678' }),
  ]

  it('los totales salen de las filas leídas', () => {
    const totals = coverageTotals(branches)
    expect(totals.counters).toBe(5)
    expect(totals.casas).toBe(2)
    expect(totals.departments).toBe(3)
    expect(totals.capitalOnly).toBe(1)
    expect(totals.withInterior).toBe(1)
  })

  it('`nationwide` exige los 19 departamentos, no «el que más tiene»', () => {
    expect(coverageTotals(branches).nationwide).toEqual([])
    const all = Array.from({ length: URUGUAY_DEPARTMENTS }, (_, i) => branch('todas', `DEPTO${i}`))
    expect(coverageTotals(all).nationwide.map(casa => casa.origin)).toEqual(['todas'])
  })

  it('el departamento más flaco es el último del cuadro', () => {
    const totals = coverageTotals(branches)
    expect(totals.thinnest?.counters).toBe(1)
    expect(['Rivera', 'Salto']).toContain(totals.thinnest?.label)
  })

  it('sin registro no afirma nada', () => {
    const empty = coverageTotals([])
    expect(empty).toMatchObject({ counters: 0, casas: 0, departments: 0, capitalOnly: 0 })
    expect(empty.thinnest).toBeNull()
  })

  it('Montevideo es la capital y no parte del interior', () => {
    expect(CAPITAL_DEPT_KEY).toBe('montevideo')
  })
})

describe('la lista en castellano', () => {
  it('cierra con «y» y no con coma', () => {
    expect(listInSpanish(['Rivera', 'Salto', 'Treinta y Tres'])).toBe(
      'Rivera, Salto y Treinta y Tres'
    )
    expect(listInSpanish(['Rivera', 'Salto'])).toBe('Rivera y Salto')
    expect(listInSpanish(['Rivera'])).toBe('Rivera')
    expect(listInSpanish([])).toBe('')
  })
})
