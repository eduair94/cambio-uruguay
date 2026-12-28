// Calidad y precio: qué destacan las opiniones, quién cobra menos que los demás y el orden que junta las dos cosas.
import { describe, expect, it } from 'vitest'
import { OPINION_TOPICS as JOB_TOPICS } from '../../../classes/negocios/topics'
import type {
  NegocioEntry,
  NegocioPrice,
  NegociosSnapshot,
  OpinionTopic,
} from '../../utils/negocios'
import {
  OPINION_TOPICS,
  opinionHighlights,
  priceLevel,
  priceRange,
  valueScore,
} from '../../utils/negocioQuality'

const price = (service: string, amount: number, patch: Partial<NegocioPrice> = {}) =>
  ({ service, amount, currency: 'UYU', kind: 'precio', ...patch }) as NegocioPrice
const entry = (patch: Partial<NegocioEntry> = {}) =>
  ({ rating: 4.8, reviews: 40, prices: [], ...patch }) as NegocioEntry
const topic = (key: string, good: number, bad = 0): OpinionTopic => ({ key, good, bad })
const opinions = (...topics: OpinionTopic[]) => ({
  opinions: { readAt: '2026-12-27', read: 5, topics },
})
const snapshotOf = (...entries: NegocioEntry[]) => ({ entries }) as NegociosSnapshot

describe('lo que destacan las opiniones', () => {
  it('los temas son los del job', () => {
    expect(Object.keys(OPINION_TOPICS).sort()).toEqual(JOB_TOPICS.map(({ key }) => key).sort())
  })
  it('hacen falta dos que coincidan, y del precio alcanza con una', () => {
    expect(
      opinionHighlights(
        entry(opinions(topic('trato', 3), topic('dolor', 1), topic('precio', 1), topic('raro', 5)))
      )
    ).toEqual({ praise: ['precio', 'trato'], complaints: [] })
  })
  it('una queja sola no se le carga a nadie, tampoco del precio', () => {
    const complaints = (bad: number) =>
      opinionHighlights(entry(opinions(topic('precio', 0, bad)))).complaints
    expect(complaints(1)).toEqual([])
    expect(complaints(2)).toEqual(['precio'])
  })
  it('con tantas a favor como en contra no se dice nada', () => {
    expect(
      opinionHighlights(entry(opinions(topic('trato', 2, 2), topic('rapidez', 0, 2))))
    ).toEqual({ praise: [], complaints: ['rapidez'] })
    expect(opinionHighlights(entry())).toEqual({ praise: [], complaints: [] })
  })
})

describe('el precio contra los demás', () => {
  let made = 0
  const clinic = (...prices: NegocioPrice[]) =>
    entry({ placeId: `p${made++}`, website: null, prices })
  const cleaning = (amount: number, patch: Partial<NegocioPrice> = {}) =>
    price('limpieza', amount, { treatment: 'limpieza', label: 'Limpieza', ...patch })
  const five = [1_200, 1_700, 1_800, 1_900, 2_600].map(amount => clinic(cleaning(amount)))
  const levelOf = (all: NegociosSnapshot, one: NegocioEntry) => priceLevel(all, one)?.level ?? null

  it('se compara con el del medio del mismo tratamiento, y dice cuál es', () => {
    const all = snapshotOf(...five)
    expect(five.map(one => levelOf(all, one))).toEqual(['bajo', 'medio', 'medio', 'medio', 'alto'])
    expect(priceLevel(all, five[0]!)).toEqual({ level: 'bajo', of: ['Limpieza'] })
  })
  it('una promoción, una etapa, la consulta gratis, un plan y otra moneda no cuentan', () => {
    const odd = clinic(
      cleaning(500, { kind: 'promo' }),
      cleaning(700, { kind: 'parte' }),
      cleaning(40, { currency: 'USD' }),
      price('consulta', 0, { treatment: 'consulta' }),
      price('plan', 500, { treatment: 'plan-individual', kind: 'mensual' })
    )
    expect(priceLevel(snapshotOf(...five, odd), odd)).toBeNull()
  })
  it('sin saber qué tratamiento es no dice que cobra más ni menos', () => {
    const unknown = clinic(price('limpieza', 300, { treatment: null }))
    const others = [300, 900, 1_000, 1_100, 1_200].map(amount => clinic(price('corte', amount)))
    expect(priceLevel(snapshotOf(...five, unknown), unknown)).toBeNull()
    expect(priceLevel(snapshotOf(...others), others[0]!)).toBeNull()
    // El rango del servicio sí se puede mostrar.
    expect(priceRange(snapshotOf(...others), others[0]!.prices[0]!)).toEqual({
      low: 300,
      high: 1_200,
      total: 5,
    })
  })
  it('las sucursales de una cadena cuentan una vez', () => {
    const chain = [1, 2, 3, 4, 5].map(branch =>
      entry({
        placeId: `c${branch}`,
        website: `https://www.cadena.uy/${branch}`,
        prices: [cleaning(900)],
      })
    )
    const all = snapshotOf(...chain, five[1]!)
    expect(priceRange(all, chain[0]!.prices[0]!)).toBeNull()
    expect(priceLevel(all, chain[0]!)).toBeNull()
    expect(priceRange(snapshotOf(...chain, ...five), cleaning(900))).toMatchObject({ total: 6 })
  })

  it('con el mismo puntaje gana el que cobra menos o del que dicen que cobra bien', () => {
    const all = snapshotOf(...five)
    const [cheap, , middle, , dear] = five.map(one => valueScore(all, one))
    expect(cheap).toBeGreaterThan(middle!)
    expect(dear).toBeLessThan(middle!)
    const said = (good: number, bad = 0) =>
      valueScore(all, entry(opinions(topic('precio', good, bad))))
    expect(said(1)).toBeGreaterThan(said(0))
    expect(said(2)).toBeGreaterThan(said(1))
    expect(said(5)).toBe(said(2))
    expect(said(0, 1)).toBe(said(0))
    expect(said(0, 2)).toBeLessThan(said(0))
  })
  it('barato no tapa una calidad claramente peor, y sin opiniones va al final', () => {
    const all = snapshotOf(...five)
    const bad = entry({ rating: 4.1, prices: five[0]!.prices })
    expect(valueScore(all, bad)).toBeLessThan(valueScore(all, five[4]!))
    expect(valueScore(all, entry({ rating: null, reviews: 0, prices: five[0]!.prices }))).toBe(0)
  })
})
