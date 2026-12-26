import { describe, expect, it } from 'vitest'
import {
  FB_PHOTOS_BASE,
  facebookGallery,
  facebookItemIdFromUrl,
  publicFacebookItem,
  withFacebookFacts,
  withFacebookPhotos,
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
  publishedAt: null,
  readAt: '2026-12-07T10:00:00.000Z',
  state: null,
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
  // La página de lo vendido muestra lo mismo que cuando estaba publicado (dueño, 26/12/2026).
  it('un aviso vendido, reservado o pausado conserva lo que se leyó de su ficha', () => {
    const doc = {
      readAt: '2026-12-07',
      found: true,
      gone: true,
      description: 'texto',
      photos: [{ name: `fb/${ID}/0123456789abcdef.jpg` }],
    }
    for (const state of ['sold', 'reserved', 'paused'] as const) {
      const view = publicFacebookItem({ ...doc, state })
      expect(view).toMatchObject({ status: 'gone', state, description: 'texto' })
      expect(view.photos).toHaveLength(1)
    }
  })
  it('lo que el vendedor borró no se muestra', () => {
    expect(
      publicFacebookItem({
        readAt: '2026-12-07',
        found: true,
        gone: true,
        state: 'removed',
        description: 'texto',
        photos: [{ name: `fb/${ID}/0123456789abcdef.jpg` }],
      })
    ).toMatchObject({ status: 'gone', state: 'removed', photos: [], description: null })
  })
  it('un aviso que no está más a la venta dice por qué: vendido, reservado o pausado', () => {
    for (const state of ['sold', 'reserved', 'paused', 'removed'] as const)
      expect(
        publicFacebookItem({ readAt: '2026-12-07', found: true, gone: true, state }).state
      ).toBe(state)
  })
  it('un aviso que quedó marcado `gone` antes de los estados se lee como pausado', () => {
    // El job lo marcó oculto sin saber por qué; hasta que lo relea no se afirma que se vendió.
    expect(publicFacebookItem({ readAt: '2026-12-07', found: true, gone: true })).toMatchObject({
      status: 'gone',
      state: 'paused',
    })
  })
  it('una tarjeta de búsqueda que lo mostró vendido alcanza, aunque la ficha no se haya leído', () => {
    expect(
      publicFacebookItem({ readAt: null, found: false, gone: true, state: 'sold' })
    ).toMatchObject({ status: 'gone', state: 'sold', readAt: null, photos: [] })
  })
  it('el estado de un aviso que sigue a la venta no sale, y el estado manda sobre `gone`', () => {
    const live = { readAt: '2026-12-07', found: true, state: 'live' }
    expect(publicFacebookItem({ ...live, gone: false })).toMatchObject({
      status: 'ok',
      state: null,
    })
    expect(publicFacebookItem({ ...live, gone: true })).toMatchObject({ status: 'ok', state: null })
    expect(publicFacebookItem({ readAt: '2026-12-07', found: true })).toMatchObject({
      status: 'ok',
      state: null,
    })
    expect(publicFacebookItem(null)).toMatchObject({ status: 'pending', state: null })
  })
  it('la fecha de publicación viaja en los tres casos: sale de la tarjeta, no de la ficha', () => {
    const at = '2026-10-05T14:00:00.000Z'
    expect(publicFacebookItem(null, at)).toMatchObject({ status: 'pending', publishedAt: at })
    expect(publicFacebookItem({ readAt: '2026-12-07', found: true }, at).publishedAt).toBe(at)
    expect(publicFacebookItem({ gone: true, state: 'sold' }, at)).toMatchObject({
      status: 'gone',
      publishedAt: at,
    })
    expect(publicFacebookItem(null).publishedAt).toBeNull()
  })
  it('un estado que no es de la lista no se publica', () => {
    expect(
      publicFacebookItem({ readAt: '2026-12-07', found: true, gone: true, state: 'banned' }).state
    ).toBe('paused')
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
      publishedAt: null,
      readAt: '2026-12-07',
      state: null,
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
  const labels = { condition: 'Estado', brand: 'Marca', published: 'Publicado' }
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
  it('la antigüedad va última, y también en un aviso pendiente o borrado', () => {
    const facts = [{ label: 'Precio', value: '$ 100' }]
    const ago = 'hace 11 semanas · 5 oct 2026'
    expect(withFacebookFacts(facts, okItem(), labels, ago).at(-1)).toEqual({
      label: 'Publicado',
      value: ago,
    })
    const removed = okItem({ status: 'gone', state: 'removed', condition: null, brand: null })
    for (const item of [okItem({ status: 'pending' }), removed])
      expect(withFacebookFacts(facts, item, labels, ago)).toEqual([
        ...facts,
        { label: 'Publicado', value: ago },
      ])
  })
  it('sin ficha no cambia nada', () => {
    const facts = [{ label: 'Estado', value: 'Usado' }]
    expect(withFacebookFacts(facts, null, labels)).toBe(facts)
  })
})

describe('withFacebookPhotos', () => {
  // Una propiedad de alquiler con un aviso de InfoCasas y uno de Facebook (pages/alquileres/[key].vue
  // y la vista rápida de /alquileres-uruguay).
  const FB = `https://www.facebook.com/marketplace/item/${ID}/`
  const IC = 'https://www.infocasas.com.uy/alquiler/1'
  type Photo = { url: string; sourceUrl: string; from: string }
  const photoOf = (url: string, sourceUrl: string): Photo => ({ url, sourceUrl, from: 'copia' })
  const photos: Photo[] = [
    { url: 'https://cdn/ic-1.jpg', sourceUrl: IC, from: 'tarjeta' },
    { url: 'https://scontent/crop.jpg', sourceUrl: FB, from: 'tarjeta' },
    { url: 'https://cdn/ic-2.jpg', sourceUrl: IC, from: 'tarjeta' },
  ]
  const copied = okItem().photos.map(photo => photo.url)

  it('las copiadas van en lugar del recorte, donde iba él, y lo demás no se mueve', () => {
    const out = withFacebookPhotos(photos, [IC, FB], () => okItem(), photoOf)
    expect(out.map(photo => photo.url)).toEqual([
      'https://cdn/ic-1.jpg',
      ...copied,
      'https://cdn/ic-2.jpg',
    ])
    expect(out[1]).toEqual({ url: copied[0], sourceUrl: FB, from: 'copia' })
  })

  it('un aviso cuya foto de tarjeta venció igual suma las copiadas, al final', () => {
    const out = withFacebookPhotos(
      photos.filter(photo => photo.sourceUrl === IC),
      [FB, IC],
      () => okItem(),
      photoOf
    )
    expect(out.map(photo => photo.url)).toEqual([
      'https://cdn/ic-1.jpg',
      'https://cdn/ic-2.jpg',
      ...copied,
    ])
  })

  it('sin ficha leída, pendiente, o sin aviso de Facebook, devuelve la misma lista', () => {
    expect(withFacebookPhotos(photos, [IC, FB], () => null, photoOf)).toBe(photos)
    expect(withFacebookPhotos(photos, [IC, FB], () => okItem({ status: 'pending' }), photoOf)).toBe(
      photos
    )
    expect(withFacebookPhotos(photos, [IC], () => okItem(), photoOf)).toBe(photos)
  })

  it('pregunta por el id de cada aviso de Facebook, no por los demás', () => {
    const asked: string[] = []
    withFacebookPhotos(photos, [IC, FB, FB], id => (asked.push(id), null), photoOf)
    expect(asked).toEqual([ID])
  })
})
