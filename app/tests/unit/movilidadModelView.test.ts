import { describe, expect, it } from 'vitest'
import type { MonopatinModelSummary } from '~/utils/monopatinModelos'
import {
  MOVILIDAD_MODEL_QUICK_PHOTOS,
  MOVILIDAD_MODEL_VIEW,
  movilidadModelOrder,
  movilidadModelPictures,
  movilidadModelRows,
} from '~/utils/movilidadModelView'

const summary = (
  slug: string,
  over: Partial<MonopatinModelSummary> = {}
): MonopatinModelSummary => ({
  slug,
  name: slug,
  brandLabel: 'Marca',
  modelLabel: slug,
  variant: 'urbana',
  image: null,
  newMin: null,
  newMedian: null,
  usedMin: null,
  sellers: 2,
  listings: 2,
  indexable: true,
  specs: null,
  ...over,
})

describe('movilidadModelRows', () => {
  it('guarda el lugar de llegada y ordena por el precio nuevo, o el usado si no hay nuevo', () => {
    const rows = movilidadModelRows([
      summary('a', { newMin: 30000, usedMin: 20000 }),
      summary('b', { usedMin: 15000 }),
      summary('c'),
    ])
    expect(rows.map(row => [row.rank, row.fromPrice])).toEqual([
      [0, 30000],
      [1, 15000],
      [2, null],
    ])
  })
})

describe('movilidadModelOrder', () => {
  const rows = movilidadModelRows([
    summary('cara', { newMin: 50000, sellers: 5 }),
    summary('sin-precio', { sellers: 9 }),
    summary('barata', { newMin: 20000, sellers: 2 }),
    summary('media', { newMin: 30000, sellers: 5 }),
  ])
  const slugs = (sort: Parameters<typeof movilidadModelOrder>[1]) =>
    movilidadModelOrder(rows, sort).map(row => row.slug)

  it('sin orden elegido deja el del catálogo', () => {
    expect(slugs([])).toEqual(['cara', 'sin-precio', 'barata', 'media'])
  })

  it('el más barato primero, y el que no tiene precio al final en los dos sentidos', () => {
    expect(slugs([{ key: 'fromPrice', order: 'asc' }])).toEqual([
      'barata',
      'media',
      'cara',
      'sin-precio',
    ])
    expect(slugs([{ key: 'fromPrice', order: 'desc' }])).toEqual([
      'cara',
      'media',
      'barata',
      'sin-precio',
    ])
  })

  it('un empate respeta el lugar del catálogo', () => {
    expect(slugs([{ key: 'sellers', order: 'desc' }])).toEqual([
      'sin-precio',
      'cara',
      'media',
      'barata',
    ])
  })

  it('por nombre, en español', () => {
    expect(slugs([{ key: 'name', order: 'asc' }])).toEqual([
      'barata',
      'cara',
      'media',
      'sin-precio',
    ])
  })
})

describe('movilidadModelPictures', () => {
  it('la foto de la tabla primero, después las ofertas de la más barata, sin repetir', () => {
    expect(
      movilidadModelPictures('t.jpg', [
        { image: 'cara.jpg', priceUyu: 900 },
        { image: 't.jpg', priceUyu: 100 },
        { image: null, priceUyu: 200 },
        { image: 'barata.jpg', priceUyu: 300 },
      ])
    ).toEqual(['t.jpg', 'barata.jpg', 'cara.jpg'])
  })

  it('sin foto en la tabla arranca por las ofertas, y corta en el tope', () => {
    const offers = Array.from({ length: 20 }, (_, i) => ({ image: `${i}.jpg`, priceUyu: i }))
    const pictures = movilidadModelPictures(null, offers)
    expect(pictures).toHaveLength(MOVILIDAD_MODEL_QUICK_PHOTOS)
    expect(pictures[0]).toBe('0.jpg')
  })
})

describe('MOVILIDAD_MODEL_VIEW', () => {
  it('cada categoría lleva a su hub y a su comparador', () => {
    expect(MOVILIDAD_MODEL_VIEW['bicicleta-electrica'].comparePath).toBe(
      '/bicicletas-electricas-uruguay/comparar'
    )
    expect(MOVILIDAD_MODEL_VIEW['monopatin-electrico'].comparePath).toBe(
      '/monopatines-electricos-uruguay/comparar'
    )
  })
})
