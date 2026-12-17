import { describe, expect, it } from 'vitest'
import {
  preciosLevelLabel,
  preciosLevelTone,
  preciosMapsUrl,
  preciosPhotoFile,
  preciosPhotoMime,
  preciosPhotoSrc,
  preciosPhotoUrl,
  preciosStoreIdFromSlug,
  preciosStoreKind,
  preciosStorePath,
  preciosStoreSlug,
  preciosVsMedianLabel,
} from '../../utils/preciosStores'
import { preciosStorePayload } from '../../server/utils/preciosStoreProjection'

describe('las fotos del SIPC', () => {
  it('acepta el nombre de archivo tal cual, mayúsculas incluidas', () => {
    expect(preciosPhotoFile('1652875652060.jpg')).toBe('1652875652060.jpg')
    // 20 de las 212 fotos del catálogo vienen en mayúsculas y el origen distingue.
    expect(preciosPhotoFile('1589221012345.JPG')).toBe('1589221012345.JPG')
    expect(preciosPhotoFile(' 1.png ')).toBe('1.png')
  })

  it('rechaza lo que no es un nombre de archivo de imagen', () => {
    for (const bad of ['', null, undefined, 3, '../etc/passwd', 'a/b.jpg', 'x.svg', 'x.jpg?y=1'])
      expect(preciosPhotoFile(bad)).toBeNull()
  })

  it('sirve la foto por la ruta propia y publica la URL absoluta', () => {
    expect(preciosPhotoSrc('511.jpg')).toBe('/precios-foto/511.jpg')
    expect(preciosPhotoUrl('511.jpg')).toBe('https://cambio-uruguay.com/precios-foto/511.jpg')
    expect(preciosPhotoSrc('nope')).toBeNull()
    expect(preciosPhotoMime('a.PNG')).toBe('image/png')
    expect(preciosPhotoMime('a.jpeg')).toBe('image/jpeg')
  })
})

describe('el slug de un local', () => {
  it('lleva cadena, sucursal e id, y el id manda', () => {
    const slug = preciosStoreSlug({ id: 412, name: 'Devoto - Suc. Express 18 de Julio IV' })
    expect(slug).toMatch(/^devoto-express-18-de-julio-iv-412$/)
    expect(preciosStoreIdFromSlug(slug)).toBe(412)
    expect(
      preciosStorePath({ storeId: 412, storeName: 'Devoto - Suc. Express 18 de Julio IV' })
    ).toBe(`/supermercado/${slug}`)
  })

  it('suma el departamento cuando la sucursal repite la cadena', () => {
    expect(
      preciosStoreSlug({ id: 7, name: 'La Pañalera - Suc. La Pañalera', department: 'Colonia' })
    ).toBe('la-panalera-colonia-7')
  })

  it('no arma slug sin id y no lee un id de un slug sin número', () => {
    expect(preciosStoreSlug({ name: 'Tienda Inglesa' })).toBe('')
    expect(preciosStorePath({ id: 0, name: 'x' })).toBe('')
    expect(preciosStoreIdFromSlug('tienda-inglesa')).toBeNull()
    expect(preciosStoreIdFromSlug(undefined)).toBeNull()
    expect(preciosStoreIdFromSlug('42')).toBe(42)
  })

  it('corta un nombre larguísimo sin perder el id', () => {
    const slug = preciosStoreSlug({ id: 9, name: 'Super '.repeat(40) })
    expect(slug.length).toBeLessThanOrEqual(82)
    expect(preciosStoreIdFromSlug(slug)).toBe(9)
  })
})

describe('el enlace al mapa y el tipo de local', () => {
  it('usa la coordenada cuando existe y el texto cuando no', () => {
    expect(preciosMapsUrl({ lat: -34.9, lon: -56.16 })).toContain(
      encodeURIComponent('-34.9,-56.16')
    )
    const byText = preciosMapsUrl({ name: 'Disco', address: 'Av. Italia 1234', lat: 0, lon: 0 })
    expect(byText).toContain(encodeURIComponent('Disco, Av. Italia 1234, Uruguay'))
  })

  it('distingue una farmacia de un súper', () => {
    expect(preciosStoreKind({ chain: 'Farmashop' })).toBe('farmacia')
    expect(preciosStoreKind({ name: 'Farmacia Pigalle' })).toBe('farmacia')
    expect(preciosStoreKind({ name: 'Ta - Ta - Suc. Centro' })).toBe('super')
  })
})

describe('el nivel de precios en palabras', () => {
  it('dice más barato, más caro o como la mediana', () => {
    expect(preciosLevelLabel(0.914)).toBe('8,6 % más barato')
    expect(preciosLevelLabel(1.05)).toBe('5,0 % más caro')
    expect(preciosLevelLabel(1.004)).toBe('como la mediana')
    expect(preciosLevelLabel(null)).toBe('—')
    expect(preciosLevelTone(0.9)).toBe('success')
    expect(preciosLevelTone(1.1)).toBe('warning')
    expect(preciosLevelTone(1)).toBeUndefined()
  })

  it('pone un precio contra la mediana con el mismo ±1 %', () => {
    expect(preciosVsMedianLabel(-0.123)).toBe('12 % menos')
    expect(preciosVsMedianLabel(0.2)).toBe('20 % más')
    expect(preciosVsMedianLabel(0.009)).toBe('en la mediana')
    expect(preciosVsMedianLabel(null)).toBe('—')
  })
})

describe('lo que viaja a la página de un local', () => {
  const detail = {
    day: '2026-12-17',
    store: {
      id: 412,
      name: 'Devoto - Suc. Express 18 de Julio IV',
      chain: 'Devoto',
      branch: 'Express 18 de Julio IV',
      address: 'Av. 18 de Julio 1234',
      locality: 'Montevideo, Montevideo',
      department: 'Montevideo',
      lat: -34.9,
      lon: -56.18,
      phone: '2900 0000',
      web: '',
      internalField: 'no viaja',
    },
    level: {
      ratio: 0.912345678,
      coverage: 0.85,
      rankNational: 12,
      rankedNational: 381,
      rankDepartment: 5,
      rankedDepartment: 150,
      rankChain: null,
      rankedChain: 20,
    },
    rows: [
      {
        articleId: 361,
        name: 'Aceite',
        unitRaw: '900 ml',
        image: '1.jpg',
        price: 89,
        sourceDay: '2026-12-16',
        promo: false,
        freshness: 'fresh',
        verdict: 'ok',
        median: 95,
        n: 80,
        vsMedian: -0.0631578,
        _id: 'x',
      },
      { articleId: 'mal', price: 1 },
      { articleId: 2, price: 'NaN' },
    ],
    counts: { declared: 3, current: 1, latestDay: '2026-12-16' },
    indexable: true,
    chainPeers: [
      { storeId: 412, storeName: 'Devoto', ratio: 0.9123, coverage: 0.85 },
      { ratio: 1 },
    ],
    departmentPeers: [],
    chainStores: 20,
    departmentStores: 150,
  }

  it('nombra campo por campo y redondea los cocientes', () => {
    const out = preciosStorePayload(detail)
    expect(out.store).not.toHaveProperty('internalField')
    expect(out.level?.ratio).toBe(0.9123)
    expect(out.level?.rankChain).toBeNull()
    expect(out.rows).toHaveLength(1)
    expect(out.rows[0]).not.toHaveProperty('_id')
    expect(out.rows[0]!.vsMedian).toBe(-0.0632)
    expect(out.counts).toMatchObject({ declared: 3, current: 1, stale: 0, latestDay: '2026-12-16' })
    expect(out.chainPeers).toHaveLength(1)
    expect(out.indexable).toBe(true)
  })

  it('un local que no existe viaja vacío y nunca indexable', () => {
    const out = preciosStorePayload({ day: '2026-12-17', store: null, indexable: true, rows: [{}] })
    expect(out.store).toBeNull()
    expect(out.level).toBeNull()
    expect(out.rows).toEqual([])
    expect(out.indexable).toBe(false)
  })
})
