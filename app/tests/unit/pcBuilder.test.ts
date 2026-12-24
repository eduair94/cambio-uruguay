// El armador de `/armar-pc-uruguay`: la dirección ES el armado, así que lo que se puede romper en
// silencio es que un paso pierda una pieza, que un total sume lo que el lector ya tiene, o que la
// página dé por buena una combinación que no enciende.
import { describe, expect, it } from 'vitest'
import { PC_FIXTURE_BUILDS, PC_FIXTURE_GRID, PC_FIXTURE_OFFERS } from '../fixtures/pcParts'
import {
  pcBuilderAnswer,
  pcBuilderParams,
  pcBuilderQuery,
  pcChoose,
  pcDrop,
  pcIssues,
  pcMissing,
  pcNeedsWatts,
  pcOwn,
  pcPartsOf,
  pcPublicOffer,
  pcScore,
  pcTotals,
  pcUnown,
  type PcBuilderQuery,
  type PcParts,
} from '../../utils/pcBuilder'

const answer = (query: PcBuilderQuery) => pcBuilderAnswer(PC_FIXTURE_OFFERS, PC_FIXTURE_GRID, query)
const pick = (id: string) => pcPublicOffer(PC_FIXTURE_OFFERS.find(offer => offer.id === id)!)
const partsFrom = (...ids: string[]): PcParts =>
  Object.fromEntries(ids.map(id => [pick(id).role, pick(id)]))
const ids = (...list: string[]) => pcIssues(partsFrom(...list)).map(issue => issue.id)

describe('compatibilidad', () => {
  it.each([
    ['otro zócalo', ['zonic-cpu-5600', 'zonic-mother-b650'], 'cpu-board'],
    ['una mother que pide BIOS', ['zonic-cpu-5600', 'zonic-mother-b450'], 'cpu-board-bios'],
    ['otra memoria', ['zonic-mother-a520', 'zonic-ram-ddr5'], 'board-ram'],
    ['memoria de notebook', ['zonic-ram-notebook'], 'ram-sodimm'],
    ['una fuente que no alcanza', ['zonic-gpu-4060', 'zonic-psu-450'], 'gpu-psu'],
    ['un cooler chico', ['zonic-cpu-14900k', 'ml-cooler-torre'], 'cooler-small'],
    ['un rígido como único disco', ['fb-hdd-1tb'], 'storage-hdd'],
    ['una placa sin drivers nuevos', ['fb-gpu-1080'], 'gpu-old'],
  ])('avisa: %s', (_name, list, issue) => {
    expect(ids(...list)).toContain(issue)
  })

  it('una combinación buena no dice nada', () => {
    expect(ids(...PC_FIXTURE_BUILDS[3]!.parts.map(part => part.offer))).toEqual([])
  })

  it('un procesador de los que más consumen le pide 100 W más a la fuente', () => {
    expect(pcNeedsWatts(partsFrom('zonic-gpu-4060', 'zonic-cpu-5600'))).toBe(550)
    expect(pcNeedsWatts(partsFrom('zonic-gpu-4060', 'zonic-cpu-14900k'))).toBe(650)
  })

  it('el cooler y la placa sólo faltan si el procesador no los trae', () => {
    expect(pcMissing(partsFrom('zonic-cpu-5600'))).toContain('gpu')
    expect(pcMissing(partsFrom('zonic-cpu-5600'))).not.toContain('cooler')
    expect(pcMissing(partsFrom('zonic-cpu-14900k'))).toContain('cooler')
    expect(pcMissing(partsFrom('zonic-cpu-14900k'))).not.toContain('gpu')
  })
})

describe('la respuesta', () => {
  it('sale de la grilla, y el puntaje es el mismo que publica el job', () => {
    const { slots, status, minBudget } = answer(pcBuilderQuery({ presupuesto: '1000' }))
    expect(status).toBe('ok')
    expect(minBudget).toBe(700)
    expect(pcTotals(slots!)).toEqual({ usd: 970, uyu: 970 * 42, toBuy: 7 })
    expect(pcScore(pcPartsOf(slots!))).toBe(PC_FIXTURE_BUILDS[2]!.score)
  })

  it('si no alcanza lo dice, con el primer presupuesto que sí', () => {
    const low = answer(pcBuilderQuery({ presupuesto: '400' }))
    expect(low.slots).toBeNull()
    expect(low.minBudget).toBe(700)
  })

  it('sin datos del job está en preparación, nunca vacía', () => {
    const query = pcBuilderQuery({})
    expect(pcBuilderAnswer([], PC_FIXTURE_GRID, query).status).toBe('preparing')
    expect(pcBuilderAnswer(PC_FIXTURE_OFFERS, null, query).status).toBe('preparing')
  })

  it('lo propio no suma al total y nunca sale de un aviso con dato del vendedor', () => {
    const { slots } = answer(pcBuilderQuery({ presupuesto: '700', tengo: 'gpu:rtx-3060-12gb' }))
    expect(slots!.gpu!.owned).toBe(true)
    expect(pcTotals(slots!).usd).toBeLessThanOrEqual(700)
    expect(pcTotals(slots!).toBuy).toBe(6)
    expect(JSON.stringify(slots)).not.toContain('99887766')
  })

  it('cuenta lo que ya no está publicado en vez de callarlo', () => {
    const { slots, gone } = answer(pcBuilderQuery({ piezas: 'zonic-case,vendida-ayer' }))
    expect(gone).toBe(1)
    expect(Object.keys(slots!)).toEqual(['case'])
  })

  it('la tabla de presupuestos no repite un armado que no cambia', () => {
    const { curve } = answer(pcBuilderQuery({}))
    expect(curve.map(row => row.totalUsd)).toEqual([670, 970])
  })
})

describe('los pasos del lector', () => {
  const start = pcBuilderQuery({ presupuesto: '1000', uso: 'diseno' })
  const { slots } = answer(start)

  it('cambiar una pieza conserva las otras seis y vuelve por la dirección', () => {
    const next = pcChoose(start, slots!, pick('fb-gpu-3060'))
    const read = pcBuilderQuery(pcBuilderParams(next))
    expect(read).toEqual(next)
    const changed = answer(read).slots!
    expect(changed.gpu!.offer.id).toBe('fb-gpu-3060')
    expect(Object.keys(changed)).toHaveLength(7)
    expect(changed.ram!.offer.id).toBe(slots!.ram!.offer.id)
  })

  it('«ya la tengo» sin nada elegido vuelve a buscar el resto; con un armado propio, lo respeta', () => {
    expect(pcOwn(start, slots!, 'gpu', 'gpu:rtx-4060')).toMatchObject({
      piezas: [],
      tengo: ['gpu:rtx-4060'],
    })
    const custom = pcChoose(start, slots!, pick('fb-gpu-3060'))
    const owned = pcOwn(custom, answer(custom).slots!, 'gpu', 'gpu:rtx-3060-12gb')
    expect(owned.piezas).toHaveLength(6)
    const back = pcUnown(owned, answer(owned).slots!, 'gpu')
    expect(back.tengo).toEqual([])
    expect(back.piezas).toHaveLength(7)
  })

  it('sacar una pieza la saca, y nada más', () => {
    const next = pcDrop(start, slots!, 'gpu')
    expect(next.piezas).toHaveLength(6)
    expect(next.piezas).not.toContain('zonic-gpu-4060')
  })

  it('una dirección inventada no pasa', () => {
    expect(
      pcBuilderQuery({
        uso: 'minar',
        modo: 'robado',
        presupuesto: '-5',
        piezas: '<script>,A B,ok-pieza',
        tengo: 'gpu:rtx-3060,otra:cosa',
        traer: 'cpu,otra',
        tiendas: 'gpu:ebay-used,case:amazon-new,gpu:temu',
        usadas: 'quizas',
        envios: '9',
        gastado: '-20',
      })
    ).toEqual({
      uso: 'juegos',
      modo: 'mixto',
      presupuesto: 300,
      piezas: ['ok-pieza'],
      tengo: ['gpu:rtx-3060'],
      traer: ['cpu'],
      tiendas: ['gpu:ebay-used'],
      usadas: null,
      envios: 3,
      gastado: 0,
    })
  })
})
