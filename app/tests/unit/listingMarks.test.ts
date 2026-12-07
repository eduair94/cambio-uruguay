import { describe, expect, it } from 'vitest'
import {
  LISTING_HIDDEN_LIMITS,
  LISTING_SAVED_LIMITS,
  addListingMark,
  parseListingMarks,
  removeListingMark,
  reviewTotal,
  tidyListingMarks,
  type ListingMark,
} from '../../utils/listingMarks'

// Los avisos ocultos y los autos guardados del modo repaso (docs/app/MODO_REPASO.md) viven en
// localStorage: lo que se lee de ahí puede venir roto, viejo o tocado a mano.

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 5)
const mark = (key: string, at = NOW, extra: Partial<ListingMark> = {}): ListingMark => ({
  key,
  at,
  title: `Aviso ${key}`,
  price: 'US$ 11.990',
  picture: 'https://http2.mlstatic.com/foto.webp',
  meta: '2019 · 87.700 km',
  ...extra,
})

describe('las marcas de avisos', () => {
  it('la más nueva primero, sin repetidas y dentro del tope', () => {
    const list = tidyListingMarks(
      [mark('a', NOW - 3), mark('b', NOW - 1), mark('a', NOW - 2), mark('c', NOW - 5)],
      NOW,
      { limit: 2, maxAgeMs: null }
    )
    expect(list.map(item => item.key)).toEqual(['b', 'a'])
  })

  it('un oculto se olvida a los dos meses; un guardado no vence', () => {
    const old = [mark('viejo', NOW - 61 * DAY), mark('nuevo', NOW - DAY)]
    expect(tidyListingMarks(old, NOW, LISTING_HIDDEN_LIMITS).map(item => item.key)).toEqual([
      'nuevo',
    ])
    expect(tidyListingMarks(old, NOW, LISTING_SAVED_LIMITS)).toHaveLength(2)
  })

  it('lo roto se descarta sin romper la lista', () => {
    expect(parseListingMarks('{no es json', NOW, LISTING_HIDDEN_LIMITS)).toEqual([])
    expect(parseListingMarks('{"key":"a"}', NOW, LISTING_HIDDEN_LIMITS)).toEqual([])
    expect(parseListingMarks(null, NOW, LISTING_HIDDEN_LIMITS)).toEqual([])
    const raw = JSON.stringify([{ key: '', at: NOW }, { key: 'ok', at: NOW }, { at: NOW }, 'x'])
    expect(parseListingMarks(raw, NOW, LISTING_HIDDEN_LIMITS).map(item => item.key)).toEqual(['ok'])
  })

  // Lo guardado se dibuja tal cual en un <img>: sólo una foto https.
  it('sólo guarda fotos https', () => {
    for (const picture of ['javascript:alert(1)', 'http://x.com/a.jpg', 'data:image/png;base64,x'])
      expect(
        tidyListingMarks([mark('a', NOW, { picture })], NOW, LISTING_SAVED_LIMITS)[0]!.picture
      ).toBeNull()
  })

  it('«Aviso 3 de N» descuenta los ocultos ya cargados', () => {
    expect(reviewTotal(214, 24, 22)).toBe(212)
    expect(reviewTotal(null, 24, 22)).toBeNull()
    // Un total viejo nunca queda por debajo de lo que se ve.
    expect(reviewTotal(5, 24, 22)).toBe(22)
  })

  it('agregar uno que ya estaba lo pasa adelante; quitar lo saca', () => {
    let list = [mark('a', NOW - 10), mark('b', NOW - 5)]
    list = addListingMark(list, mark('a', NOW), NOW, LISTING_SAVED_LIMITS)
    expect(list.map(item => item.key)).toEqual(['a', 'b'])
    expect(removeListingMark(list, 'a').map(item => item.key)).toEqual(['b'])
  })
})
