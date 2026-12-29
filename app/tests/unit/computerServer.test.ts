import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  computerFilterChips,
  computerFilterMatches,
  computerMatch,
  computerNormalizeQuery,
  computerQueryParams,
  computerSortRows,
  computerSortSpec,
} from '~/utils/computadoras'
import {
  COMPUTER_KWH_UYU,
  computerDailyCost,
  computerPowerRows,
  computerPowerText,
  computerServerAdvice,
  computerServerBreakdown,
  computerServerText,
  computerWattsForDailyCost,
} from '~/utils/computerServer'
import type { ComputerPublicListing } from '~/utils/computadorasPublic'
import { uteExtraKwhPrice } from '~/utils/householdBills'

const TODAY = '2026-12-27'
const q = (raw: Record<string, unknown>) => computerNormalizeQuery(raw)

const listing = (slug: string, averageW: number | null, server: Record<string, unknown> = {}) =>
  ({
    slug,
    kind: 'desktop',
    lastSeen: TODAY,
    priceUsd: 300,
    faults: [],
    power:
      averageW == null
        ? null
        : { idleW: averageW - 10, averageW, loadW: averageW + 60, fullW: null, approx: false },
    server:
      averageW == null
        ? null
        : {
            score: 50,
            cpu: 40,
            ram: 50,
            power: 60,
            storage: 85,
            efficiency: 40,
            value: 20,
            fit: true,
            ...server,
          },
  }) as unknown as ComputerPublicListing

describe('gasto de luz', () => {
  it('100 W prendidos todo el día son 2,4 kWh al precio que usa el resto del sitio', () => {
    expect(computerDailyCost(100)).toBeCloseTo(2.4 * COMPUTER_KWH_UYU, 6)
    expect(uteExtraKwhPrice()).toBeCloseTo(COMPUTER_KWH_UYU, 2)
  })

  it('la tarifa que usa el job para ordenar por costo es la del sitio', () => {
    // La misma comparación está en tests/computadoras/app_mirror.test.ts: un cambio sólo del app no
    // corre los tests del backend, y un ajuste de UTE se carga justo acá.
    const source = readFileSync(
      fileURLToPath(new URL('../../../classes/computadoras/server.ts', import.meta.url)),
      'utf8'
    )
    const price = Number(/SERVER_KWH_UYU = ([\d.]+)/.exec(source)?.[1])
    expect(Math.abs(price / COMPUTER_KWH_UYU - 1)).toBeLessThan(0.02)
  })

  it('el tope del filtro nunca deja pasar una que gasta más', () => {
    for (const uyu of [3, 5, 10, 15, 20]) {
      const watts = computerWattsForDailyCost(uyu)
      expect(computerDailyCost(watts)).toBeLessThanOrEqual(uyu)
      expect(computerDailyCost(watts + 1)).toBeGreaterThan(uyu)
    }
  })

  it('la tabla no inventa la fila de la placa cuando no hay placa', () => {
    const plain = listing('a', 40)
    expect(computerPowerRows(plain)).toHaveLength(3)
    const gaming = { ...plain, power: { ...plain.power!, fullW: 320 } }
    expect(computerPowerRows(gaming).at(-1)).toMatchObject({ watts: '320 W' })
    expect(computerPowerRows(listing('b', null))).toEqual([])
  })

  it('dice watts y pesos, y nada si la fila es de antes', () => {
    expect(computerPowerText(listing('a', 40))).toMatch(/^Unos 40 W: \$ 10,3 de luz por día$/)
    expect(computerPowerText({} as ComputerPublicListing)).toBeNull()
    expect(computerServerText({} as ComputerPublicListing)).toBeNull()
  })

  it('el desglose calla lo que el aviso no declara', () => {
    expect(computerServerText(listing('a', 40))).toBe('50 de 100')
    expect(computerServerBreakdown(listing('a', 40, { ram: null }))).toBe(
      'procesador 40 · bajo consumo 60 · disco 85'
    )
  })
})

describe('consejo de la ficha', () => {
  const advice = (extra: Record<string, unknown>) =>
    computerServerAdvice({ ...listing('a', 40), ...extra } as ComputerPublicListing)

  it('no contradice lo que dice el aviso', () => {
    expect(advice({ kind: 'notebook' })).toContain('la cubre en un corte de luz')
    expect(advice({ kind: 'notebook', faults: ['bateria'] })).not.toContain('la cubre')
    expect(advice({ gpuDedicated: true })).toContain('placa de video')
    expect(advice({ gpuDedicated: false })).not.toContain('placa de video')
    expect(advice({ kind: 'all-in-one' })).not.toContain('silenciosa')
    expect(advice({ server: null })).toBeNull()
  })
})

describe('filtros y órdenes de servidor', () => {
  const rows = [
    listing('torre', 90, { score: 60, efficiency: 20, value: 30 }),
    listing('mini', 15, { score: 55, efficiency: 60, value: 25 }),
    listing('vieja', 55, { score: 20, efficiency: 10, value: null, fit: false }),
    listing('sin-dato', null),
  ]
  const run = (raw: Record<string, unknown>) => {
    const query = q({ tipo: 'todos', ...raw })
    const match = computerMatch(query, TODAY, 4)
    return computerSortRows(
      rows.filter(row => computerFilterMatches(match, row)),
      computerSortSpec(query.orden)
    ).map(row => row.slug)
  }

  it('cada orden pone primero lo que promete', () => {
    expect(run({ orden: 'servidor' })).toEqual(['torre', 'mini', 'vieja', 'sin-dato'])
    expect(run({ orden: 'eficiencia' })).toEqual(['mini', 'torre', 'vieja', 'sin-dato'])
    // Lo que no tiene el dato no puede encabezar «menor gasto» ni entrar en «por su costo».
    expect(run({ orden: 'luz' })).toEqual(['mini', 'vieja', 'torre'])
    expect(run({ orden: 'servidor_costo' })).toEqual(['torre', 'mini'])
  })

  it('el filtro y el tope de luz se combinan con cualquier orden', () => {
    expect(run({ servidor: '1', orden: 'luz' })).toEqual(['mini', 'torre'])
    expect(run({ luzMax: '15', orden: 'luz' })).toEqual(['mini', 'vieja'])
    expect(run({ luzMax: '5', orden: 'servidor' })).toEqual(['mini'])
  })

  it('van y vuelven por la URL, con su chip; un tope que no está en la lista se ignora', () => {
    const query = q({ servidor: '1', luzMax: '10' })
    expect(computerQueryParams(query)).toMatchObject({ servidor: '1', luzMax: '10' })
    expect(computerFilterChips(query).map(chip => chip.label)).toEqual(
      expect.arrayContaining(['Sirve de servidor en casa', 'Hasta $ 10 de luz por día'])
    )
    expect(q({ luzMax: '7' }).luzMax).toBeNull()
  })
})
