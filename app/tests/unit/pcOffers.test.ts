// `/componentes-pc-uruguay` y el «Cambiar» del armador: la misma lista.
import { describe, expect, it } from 'vitest'
import { PC_FIXTURE_DAY, PC_FIXTURE_OFFERS } from '../fixtures/pcParts'
import { computerUsd } from '../../utils/computadoras'
import {
  pcOfferChips,
  pcOffersAnswer,
  pcOffersFiltered,
  pcOffersOf,
  pcOffersParams,
  pcOffersQuery,
  pcOffersWithout,
  pcWithFacts,
} from '../../utils/pcOffers'

const list = (raw: Record<string, unknown>, around: string[] = []) =>
  pcOffersAnswer(PC_FIXTURE_OFFERS, PC_FIXTURE_DAY, pcOffersQuery(raw), around)

describe('la lista de componentes', () => {
  it('abre con los que más bajo piden contra su mediana, y sin mediana van al final', () => {
    const { items, total } = list({})
    expect(total).toBe(PC_FIXTURE_OFFERS.length)
    expect(items.slice(0, 3).map(item => item.belowPct)).toEqual([25, 20, 4])
    expect(items.at(-1)!.belowPct).toBeNull()
  })

  it('una oferta que la base devuelve sin `facts` se lista, no tira la página', () => {
    const stored = PC_FIXTURE_OFFERS.map(({ facts, ...offer }) =>
      Object.keys(facts).length && offer.role !== 'case' ? { ...offer, facts } : offer
    ) as typeof PC_FIXTURE_OFFERS
    expect(stored.some(offer => !offer.facts)).toBe(true)
    const answer = pcOffersAnswer(pcWithFacts(stored), PC_FIXTURE_DAY, pcOffersQuery({}))
    expect(answer.total).toBe(PC_FIXTURE_OFFERS.length)
  })

  it('no entrega quién vende cuando es un particular', () => {
    expect(JSON.stringify(list({}))).not.toContain('99887766')
  })

  it('cada filtro acepta varios valores y cada lista cuenta lo que hay del otro lado', () => {
    const { total, facets } = list({ pieza: 'gpu,ram', estado: 'usado' })
    expect(total).toBe(3)
    expect(facets.pieza.find(row => row.value === 'storage')?.count).toBe(1)
    expect(facets.estado.find(row => row.value === 'nuevo')?.count).toBe(4)
    expect(facets.modelo.some(row => row.value.startsWith('case:'))).toBe(false)
  })

  it('un modelo encuentra también sus variantes de memoria', () => {
    expect(list({ modelo: 'gpu:rtx-3060' }).items.map(item => item.id)).toEqual(['fb-gpu-3060'])
  })

  it('busca sin tildes y por todas las palabras', () => {
    expect(list({ q: 'grafica 12GB' }).total).toBe(1)
    expect(list({ q: 'grafica 24gb' }).total).toBe(0)
  })

  it('al cambiar una pieza sólo ofrece las que entran con las demás', () => {
    const boards = list({ pieza: 'motherboard' }, ['zonic-cpu-5600', 'zonic-ram-ddr4'])
    expect(boards.items.map(item => item.id).sort()).toEqual([
      'zonic-mother-a520',
      'zonic-mother-b450',
    ])
    const supplies = list({ pieza: 'psu' }, ['zonic-gpu-4060', 'zonic-cpu-5600'])
    expect(supplies.items.map(item => item.id)).toEqual(['zonic-psu-650'])
  })

  it('la dirección va y vuelve, y sólo la limpia se indexa', () => {
    const query = pcOffersQuery({
      pieza: 'gpu,cpu',
      estado: 'usado',
      precioMinUsd: '900',
      precioMaxUsd: '100',
      buenas: '1',
      orden: 'relacion',
      pagina: '2',
    })
    expect(query).toMatchObject({ precioMinUsd: 100, precioMaxUsd: 900 })
    expect(pcOffersQuery(pcOffersParams(query))).toEqual(query)
    expect(pcOffersFiltered(query)).toBe(true)
    expect(pcOffersFiltered(pcOffersQuery({}))).toBe(false)
  })

  it('cada chip saca lo suyo', () => {
    const query = pcOffersQuery({ pieza: 'gpu', precioMaxUsd: '500', q: 'rtx' })
    const chips = pcOfferChips(query, list({}).facets)
    expect(chips.map(chip => chip.label)).toEqual([
      '«rtx»',
      'Placas de video',
      `Hasta ${computerUsd(500)}`,
    ])
    const rest = chips.reduce((left, chip) => pcOffersWithout(left, chip.keys), query)
    expect(pcOffersFiltered(rest)).toBe(false)
  })

  it('el enlace de una tabla lleva a los avisos de esa pieza y ese estado', () => {
    const { query } = pcOffersOf('gpu:rtx-3060-12gb', 'used')
    expect(list(query).items.map(item => item.id)).toEqual(['fb-gpu-3060'])
  })
})
