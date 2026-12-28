// Lo que la página de un residencial o de un negocio trae en vivo de Google Maps al tocar el botón.
import { describe, expect, it, vi } from 'vitest'
import { readPlaceGoogleLive } from '../../server/utils/placeGoogleLive'

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])
const place = {
  name: 'Residencial Ñandú & Cía',
  rating: 4.6,
  user_ratings_total: 12,
  url: 'https://maps.google.com/?cid=1',
  reviews: [
    {
      author_name: 'Ana',
      author_url: 'https://www.google.com/maps/contrib/1',
      rating: 5,
      relative_time_description: 'Hace 8 meses',
      text: ' Muy atentos. ',
    },
    { author_name: 'Sin texto', rating: 1, text: ' ' },
    { author_name: 'Luis', author_url: 'javascript:alert(1)', rating: 2, text: 'Mal.' },
  ],
  photos: [
    { photo_reference: 'visita', html_attributions: ['<a href="x">Ana</a>'] },
    {
      photo_reference: 'propia',
      html_attributions: ['<a href="x">Residencial Ñandú &amp; Cía</a>'],
    },
    { photo_reference: 'rota', html_attributions: ['<a href="x">Residencial Ñandú &amp; Cía</a>'] },
  ],
}

describe('readPlaceGoogleLive', () => {
  it('trae las opiniones con texto y sólo las fotos que subió el negocio', async () => {
    const photo = vi.fn(async (reference: string) => {
      if (reference === 'rota') throw new Error('502')
      return JPEG
    })
    const live = await readPlaceGoogleLive('id', {
      details: async () => ({ status: 'OK', result: place }),
      photo,
    })
    expect(live).toMatchObject({ rating: 4.6, count: 12, url: 'https://maps.google.com/?cid=1' })
    expect(live!.reviews.map(review => [review.author, review.authorUrl, review.text])).toEqual([
      ['Ana', 'https://www.google.com/maps/contrib/1', 'Muy atentos.'],
      ['Luis', null, 'Mal.'],
    ])
    expect(photo.mock.calls.map(([reference]) => reference)).toEqual(['propia', 'rota'])
    expect(live!.photos).toEqual([`data:image/jpeg;base64,${Buffer.from(JPEG).toString('base64')}`])
  })

  it('no publica como foto lo que no es un JPEG', async () => {
    const live = await readPlaceGoogleLive('id', {
      details: async () => ({ status: 'OK', result: place }),
      photo: async () => new TextEncoder().encode('<html>'),
    })
    expect(live!.photos).toEqual([])
  })

  it('null si Google no contesta o no lo encuentra', async () => {
    const photo = async () => JPEG
    for (const details of [
      async () => ({ status: 'NOT_FOUND' }),
      async () => {
        throw new Error('timeout')
      },
    ])
      expect(await readPlaceGoogleLive('id', { details, photo })).toBeNull()
  })
})
