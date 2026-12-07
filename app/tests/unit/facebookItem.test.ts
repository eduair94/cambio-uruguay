import { describe, expect, it } from 'vitest'
import {
  FB_PHOTOS_BASE,
  facebookGallery,
  facebookItemIdFromUrl,
  publicFacebookItem,
  withFacebookFacts,
  type FacebookItemView,
} from '~/utils/facebookItem'

// Lo que la vista rápida toma de la ficha de un aviso de Facebook (docs/app/FB_FOTOS.md).

const ID = '1234567890123456'
const okItem = (over: Partial<FacebookItemView> = {}): FacebookItemView => ({
  status: 'ok',
  photos: [
    { url: `${FB_PHOTOS_BASE}fb/${ID}/0123456789abcdef.jpg`, width: 960, height: 720 },
    { url: `${FB_PHOTOS_BASE}fb/${ID}/fedcba9876543210.jpg`, width: 960, height: 720 },
  ],
  description: 'Anda perfecto.',
  condition: 'Usado - Como nuevo',
  brand: 'Gamma',
  readAt: '2026-12-07T10:00:00.000Z',
  ...over,
})

describe('facebookItemIdFromUrl', () => {
  it('lee el id de una ficha de Marketplace, con o sin www, m. o web.', () => {
    for (const host of ['www.', 'm.', 'web.', ''])
      expect(facebookItemIdFromUrl(`https://${host}facebook.com/marketplace/item/${ID}/`)).toBe(ID)
    expect(facebookItemIdFromUrl(`https://www.facebook.com/marketplace/item/${ID}?ref=x`)).toBe(ID)
    expect(facebookItemIdFromUrl(`https://www.facebook.com/marketplace/item/${ID}`)).toBe(ID)
  })
  it('cualquier otro enlace no es un aviso de Facebook', () => {
    expect(facebookItemIdFromUrl(null)).toBeNull()
    expect(facebookItemIdFromUrl('https://articulo.mercadolibre.com.uy/MLU-123')).toBeNull()
    expect(facebookItemIdFromUrl(`https://evil.com/facebook.com/marketplace/item/${ID}`)).toBeNull()
    expect(
      facebookItemIdFromUrl(`https://www.facebook.com/marketplace/item/${ID}0000000`)
    ).toBeNull()
    expect(facebookItemIdFromUrl('https://www.facebook.com/marketplace/item/12345')).toBeNull()
  })
})

describe('publicFacebookItem', () => {
  it('sin lectura, o con la última fallida, está pendiente', () => {
    expect(publicFacebookItem(null).status).toBe('pending')
    expect(publicFacebookItem({ requestedAt: '2026-12-07' }).status).toBe('pending')
    expect(publicFacebookItem({ readAt: '2026-12-07', found: false }).status).toBe('pending')
  })
  it('un aviso vendido o pausado no muestra nada de lo leído', () => {
    const view = publicFacebookItem({
      readAt: '2026-12-07',
      found: true,
      gone: true,
      description: 'texto',
      photos: [{ name: `fb/${ID}/0123456789abcdef.jpg` }],
    })
    expect(view).toMatchObject({ status: 'gone', photos: [], description: null })
  })
  it('proyecta campo por campo y descarta nombres que no son del bucket', () => {
    const view = publicFacebookItem({
      readAt: '2026-12-07',
      found: true,
      gone: false,
      photos: [
        { name: `fb/${ID}/0123456789abcdef.jpg`, width: 960, height: 720, b2FileId: 'secret' },
        { name: '../../etc/passwd' },
        { name: 'https://scontent.fmvd1-1.fna.fbcdn.net/x.jpg' },
      ],
      description: '  Anda perfecto.  ',
      conditionLabel: 'Usado - Bueno',
      brand: 'Gamma',
      failures: 0,
      requestedAt: '2026-12-06',
    })
    expect(view).toEqual({
      status: 'ok',
      photos: [{ url: `${FB_PHOTOS_BASE}fb/${ID}/0123456789abcdef.jpg`, width: 960, height: 720 }],
      description: 'Anda perfecto.',
      condition: 'Usado - Bueno',
      brand: 'Gamma',
      readAt: '2026-12-07',
    })
  })
})

describe('facebookGallery', () => {
  const card = ['https://scontent/card.jpg']
  it('las fotos copiadas reemplazan a la tarjeta si son al menos tantas', () => {
    expect(facebookGallery(card, okItem())).toEqual(okItem().photos.map(p => p.url))
  })
  it('sin ficha, pendiente o con menos fotos, queda la tarjeta', () => {
    expect(facebookGallery(card, null)).toBe(card)
    expect(facebookGallery(card, okItem({ status: 'pending' }))).toBe(card)
    expect(facebookGallery(card, okItem({ photos: [] }))).toBe(card)
    const three = ['a', 'b', 'c']
    expect(facebookGallery(three, okItem())).toBe(three)
  })
})

describe('withFacebookFacts', () => {
  const labels = { condition: 'Estado', brand: 'Marca' }
  it('el estado de la ficha reemplaza al de la tarjeta y la marca se suma', () => {
    const facts = [
      { label: 'Precio', value: '$ 100' },
      { label: 'estado', value: 'Usado' },
    ]
    expect(withFacebookFacts(facts, okItem(), labels)).toEqual([
      { label: 'Precio', value: '$ 100' },
      { label: 'estado', value: 'Usado - Como nuevo' },
      { label: 'Marca', value: 'Gamma' },
    ])
  })
  it('la marca de la tarjeta no se pisa', () => {
    const facts = [{ label: 'Marca', value: 'Xiaomi' }]
    expect(withFacebookFacts(facts, okItem({ condition: null }), labels)).toEqual(facts)
  })
  it('sin ficha no cambia nada', () => {
    const facts = [{ label: 'Estado', value: 'Usado' }]
    expect(withFacebookFacts(facts, null, labels)).toBe(facts)
  })
})
