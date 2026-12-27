import { describe, expect, it, vi } from 'vitest'
import { landListingMark, landPhotoRefs, landQuickView } from '../../utils/landQuickView'
import { LAND_NOW, landCardOf, landComparison, landListingOf } from './helpers/landRows'

vi.setSystemTime(LAND_NOW)

const view = (over: Parameters<typeof landCardOf>[0] = {}) => {
  const card = landCardOf(over)
  return landQuickView(card, { photos: landPhotoRefs(card), detailTo: '/x' })
}
const fact = (model: ReturnType<typeof view>, label: string) =>
  model.facts.find(item => item.label === label)?.value

describe('the photos of a land', () => {
  it('starts with the cover, repeats none and stops at the limit', () => {
    const urls = Array.from({ length: 40 }, (_, index) => `https://fotos.example/${index}.jpg`)
    const refs = landPhotoRefs(landListingOf({ image: urls[3], images: urls }))
    expect(refs).toHaveLength(24)
    expect(refs[0]!.url).toBe(urls[3])
    expect(new Set(refs.map(({ url }) => url)).size).toBe(24)
    expect(refs[0]).toMatchObject({ sourceName: 'InfoCasas' })
    expect(landPhotoRefs(landCardOf())).toEqual([])
  })
})

describe('a land in the quick view', () => {
  it('says what the advert does not say, and shows no empty row', () => {
    const model = view({ area: null, usdM2: null, sellerName: '' })
    expect(fact(model, 'Superficie')).toBe('El aviso no la aclara')
    expect(fact(model, 'Vende')).toBeUndefined()
    expect(model).toMatchObject({
      price: 'US$ 60.000',
      priceNote: null,
      compare: null,
      notices: [],
    })
    expect(model.facts.every(({ value }) => value && !/null|undefined|NaN/.test(value))).toBe(true)
  })

  it('writes the published price in its own row when the unit takes its place', () => {
    const price = { usd: 45_000, amount: 1_800_000, currency: 'UYU' as const }
    const model = view({ price: { ...price, basis: 'total', from: false }, usdM2: 75 })
    expect(model.price).toBe('$ 1.800.000')
    expect(model.priceNote).toBe('US$ 75 por m²')
    expect(fact(model, 'Precio publicado')).toBe('Unos US$ 45.000')
    const bare = view({ price: { ...price, basis: 'total', from: false }, usdM2: null })
    expect(bare.priceNote).toBe('Unos US$ 45.000')
    expect(fact(bare, 'Precio publicado')).toBeUndefined()
  })

  it('counts the photos the list did not bring', () => {
    const cover = { image: 'https://fotos.example/1.jpg', photos: 12 }
    expect(view(cover)).toMatchObject({ pictures: [cover.image], pictureTotal: 12 })
  })

  it('warns before it praises, and leaves out the readings that say nothing', () => {
    const model = view({
      conditions: ['possession'],
      compare: landComparison(),
      opportunity: { level: 'solid', reasons: ['price', 'growth'] },
      rent: {
        bedrooms: 2,
        houseUsd: 100_000,
        houseM2: 80,
        houses: 9,
        roomUsdM2: -20,
        annual: null,
        january: { q25Usd: 1, q75Usd: 2, n: 9, usd: 3_000 },
        place: 'La Barra',
      },
      growth: {
        place: 'Punta del Este',
        own: false,
        dwellings2011: 100,
        dwellings2023: 200,
        dwellingsPct: 100,
        builtSince2015Pct: null,
        emptyPct: null,
        emptyMedianM2: null,
      },
    })
    expect(model.notices?.map(({ type }) => type)).toEqual(['warning', 'info'])
    expect(model.compare).toBe('Pide 32 % menos que 14 parecidos')
    expect(fact(model, 'Para construir')).toBeUndefined()
    expect(fact(model, 'Alquiler en enero')).toBe('US$ 3.000 piden por el mes')
    // The census counts the place around it, not its own.
    expect(fact(model, 'Viviendas en la zona')).toBeUndefined()
  })

  it('links to nothing when the address of the advert is not safe', () => {
    expect(view({ url: 'javascript:alert(1)' }).externalHref).toBeNull()
  })

  it('keeps of a saved land what draws it again', () => {
    expect(landListingMark(landCardOf())).toEqual({
      key: 'infocasas-1',
      title: 'Terreno en venta',
      price: 'US$ 60.000',
      picture: null,
      meta: 'Terreno · 600 m² · La Barra · Punta del Este',
    })
  })
})
