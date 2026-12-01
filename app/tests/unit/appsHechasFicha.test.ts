import { describe, expect, it } from 'vitest'
import type { HechaEnUyPublic } from '../../utils/appsHechasEnUruguay'
import {
  FICHA_DESCRIPTION_MAX,
  FICHA_TITLE_MAX,
  fichaDescription,
  fichaAppNode,
  fichaLdType,
  fichaRelated,
  fichaTitle,
} from '../../utils/appsHechasFicha'

const SITE = 'https://cambio-uruguay.com'

function app(patch: Partial<HechaEnUyPublic> = {}): HechaEnUyPublic {
  return {
    id: 'firmauy',
    name: 'FirmaUY',
    platforms: ['biblioteca'],
    category: 'codigo-abierto',
    what: 'Firma y verifica documentos PDF, XML y cualquier archivo con la cédula uruguaya desde la terminal o desde Python, y revisa la cadena de confianza en la propia computadora.',
    tagline: 'para firmar con la cédula desde la terminal',
    uruguayBy: 'para-uruguay',
    origin: 'x.',
    source: 'https://pypi.org/project/firmauy/',
    verifiedAt: '2026-12-01',
    url: 'https://pypi.org/project/firmauy/',
    howItWorks: [],
    features: [],
    audience: '',
    priceKind: 'codigo-abierto',
    price: 'Código abierto, con licencia Apache 2.0.',
    faq: [],
    sources: [],
    shots: [
      {
        kind: 'desktop',
        src: '/api/apps-hechas/shot/firmauy/desktop-0123456789ab.webp',
        w: 1280,
        h: 800,
        alt: 'x',
      },
    ],
    stale: false,
    listedAt: '2026-12-01',
    updatedAt: '2026-12-01',
    ...patch,
  }
}

describe('fichaTitle / fichaDescription', () => {
  it('el título entra en el presupuesto y empieza por el nombre', () => {
    const t = fichaTitle(app())
    expect(t.length).toBeLessThanOrEqual(FICHA_TITLE_MAX)
    expect(t.startsWith('FirmaUY:')).toBe(true)
    expect(t.endsWith(' ')).toBe(false)
  })

  it('un nombre largo va solo', () => {
    const t = fichaTitle(app({ name: 'Clara: Bienestar Digital para toda la familia' }))
    expect(t.length).toBeLessThanOrEqual(FICHA_TITLE_MAX)
    expect(t.startsWith('Clara')).toBe(true)
  })

  it('la descripción entra en 155 y corta en palabra con «…»', () => {
    const d = fichaDescription(app({ what: 'palabra '.repeat(40).trim() + '.' }))
    expect(d.length).toBeLessThanOrEqual(FICHA_DESCRIPTION_MAX)
    expect(d.endsWith('…')).toBe(true)
    expect(d).not.toMatch(/palab…$/)
    expect(fichaDescription(app({ what: 'Corta y entera.' }))).toBe('Corta y entera.')
  })
})

describe('fichaAppNode', () => {
  const canonical = `${SITE}/apps-hechas-en-uruguay/firmauy`

  it('el tipo sale de las plataformas', () => {
    expect(fichaLdType(app({ platforms: ['web'] }))).toBe('WebApplication')
    expect(fichaLdType(app({ platforms: ['web', 'android'], android: { id: 'com.x.y' } }))).toBe(
      'MobileApplication'
    )
    expect(fichaLdType(app())).toBe('SoftwareApplication')
  })

  it('offers sólo con gratis o código abierto, y nunca una calificación', () => {
    const node = (a: HechaEnUyPublic) => fichaAppNode(a, canonical, SITE)
    expect(node(app()).offers).toEqual({ '@type': 'Offer', price: 0, priceCurrency: 'UYU' })
    expect(node(app({ priceKind: 'gratis' })).offers).toBeTruthy()
    expect(node(app({ priceKind: 'pago' })).offers).toBeUndefined()
    expect(node(app({ priceKind: null, price: undefined })).offers).toBeUndefined()
    expect(JSON.stringify(fichaAppNode(app(), canonical, SITE))).not.toContain('aggregateRating')
  })

  it('la imagen es la captura de escritorio, absoluta; sin captura, sin imagen', () => {
    expect(fichaAppNode(app(), canonical, SITE).image).toBe(
      `${SITE}/api/apps-hechas/shot/firmauy/desktop-0123456789ab.webp`
    )
    expect(fichaAppNode(app({ shots: [] }), canonical, SITE).image).toBeUndefined()
  })
})

describe('fichaRelated', () => {
  it('excluye la propia, prefiere la misma categoría y respeta el tope', () => {
    const items = [
      app(),
      app({ id: 'python-social-auth', category: 'codigo-abierto' }),
      app({ id: 'luce', category: 'dia-a-dia' }),
      app({ id: 'subtitio', category: 'herramientas' }),
      app({ id: 'kiosko', category: 'negocios' }),
      app({ id: 'gymapp', category: 'negocios' }),
    ]
    const rel = fichaRelated(items[0]!, items, 4)
    expect(rel.map(r => r.id)).not.toContain('firmauy')
    expect(rel[0]!.id).toBe('python-social-auth')
    expect(rel).toHaveLength(4)
  })
})
