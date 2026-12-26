import { describe, expect, it } from 'vitest'
import type { HechaEnUyPublic } from '../../utils/appsHechasEnUruguay'
import {
  appsHechasViewerPhotos,
  FICHA_DESCRIPTION_MAX,
  FICHA_TITLE_MAX,
  fichaDescription,
  fichaAppNode,
  fichaLdType,
  fichaRelated,
  fichaReleaseLine,
  fichaTagline,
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

describe('títulos de las 12 fichas publicadas', () => {
  // Los nombres y frases cortas cargados el 2026-12-01: ningún título se corta a mitad de frase.
  const PUBLISHED: [string, string][] = [
    ['Carpincho', 'con el dólar, la nafta y los feriados'],
    ['Clara: Bienestar Digital', 'un temporizador de pantallas para chicos'],
    ['datosUruguay', 'con calculadoras laborales e indicadores oficiales'],
    ['FirmaUY', 'para firmar con la cédula desde la terminal'],
    ['GymApp', 'el sistema de un gimnasio'],
    ['Kiosko.uy', 'la caja y el stock de un almacén'],
    ['LibreCourseUY', 'la comunidad para hacer tu primera contribución al código abierto'],
    ['Luce', 'que busca ropa en más de 400 tiendas uruguayas'],
    [
      'El mapa en clave: 5 pistas para descubrir Uruguay',
      'un juego para adivinar departamentos por su código oficial',
    ],
    ['Python Social Auth', 'una biblioteca de código abierto para Python'],
    ['Subtitio.ai', 'que traduce subtítulos con IA'],
    ['Your Starry Map', 'que arma mapas de estrellas para imprimir'],
  ]

  it('entran en el presupuesto y son la frase entera o «qué es y cómo funciona»', () => {
    for (const [name, tagline] of PUBLISHED) {
      const t = fichaTitle({ name, tagline })
      const tag = fichaTagline({ tagline })
      expect(t.length, t).toBeLessThanOrEqual(FICHA_TITLE_MAX)
      expect(t.endsWith(tag) || t.endsWith('qué es y cómo funciona') || t === name, t).toBe(true)
    }
  })

  it('la frase corta se lee sola: sin el «que» de la lista', () => {
    expect(fichaTagline({ tagline: 'que traduce subtítulos con IA' })).toBe(
      'traduce subtítulos con IA'
    )
    expect(fichaTitle({ name: 'Subtitio.ai', tagline: 'que traduce subtítulos con IA' })).toBe(
      'Subtitio.ai: traduce subtítulos con IA'
    )
    expect(
      fichaTitle({ name: 'El mapa en clave: 5 pistas para descubrir Uruguay', tagline: 'un juego' })
    ).toBe('El mapa en clave: un juego')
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
  const game = (id: string, publisher?: string, genre: HechaEnUyPublic['genre'] = 'rol') =>
    app({ id, category: 'juegos', genre, publisher })

  it('excluye la propia, prefiere la misma categoría y respeta el tope', () => {
    const items = [
      app(),
      app({ id: 'luce', category: 'dia-a-dia' }),
      app({ id: 'python-social-auth', category: 'codigo-abierto' }),
      app({ id: 'subtitio', category: 'herramientas' }),
      app({ id: 'kiosko', category: 'negocios' }),
      app({ id: 'gymapp', category: 'negocios' }),
      game('kingdom-rush'),
    ]
    const ids = fichaRelated(items[0]!, items, 4).map(r => r.id)
    expect(ids).toEqual(['python-social-auth', 'luce', 'subtitio', 'kiosko'])
  })

  it('un juego lleva a los de su estudio, después a los de su género, y nunca a una app', () => {
    const items = [
      app(),
      game('otro-genero', 'Pomelo Games, según su web', 'accion'),
      game('mismo-genero', 'Isoca Games, según su ficha de Steam'),
      game('propio', 'Ironhide Game Studio, según su web'),
      game('mismo-estudio', 'Ironhide Game Studio, según su web', 'estrategia'),
    ]
    expect(fichaRelated(items[3]!, items, 4).map(r => r.id)).toEqual([
      'mismo-estudio',
      'mismo-genero',
      'otro-genero',
    ])
  })
})

describe('un juego de Steam', () => {
  const cover = 'https://shared.akamai.steamstatic.com/x/header.jpg'
  const steamInfo: HechaEnUyPublic['steamInfo'] = {
    state: 'disponible',
    releaseDate: '2014-07-28',
    releasePrecision: 'dia',
    isFree: false,
    listPriceUyu: 142,
    coverUrl: cover,
    screenshots: [],
    reviews: { count: 10, percentPositive: 90 },
    checkedAt: '2026-12-23T00:00:00Z',
  }

  it('el nodo lleva la portada, los sistemas y nada de reseñas', () => {
    const node = fichaAppNode(
      app({ platforms: ['windows', 'mac'], category: 'juegos', priceKind: 'pago', steamInfo }),
      `${SITE}/x`,
      SITE
    )
    expect(node).toMatchObject({
      '@type': 'SoftwareApplication',
      image: cover,
      operatingSystem: 'Windows, macOS',
      applicationCategory: 'GameApplication',
    })
    expect(JSON.stringify(node)).not.toMatch(/aggregateRating|142/)
  })

  it('la salida se dice con la precisión que publicó el estudio', () => {
    const line = (patch: Partial<NonNullable<typeof steamInfo>>) =>
      fichaReleaseLine({ ...steamInfo!, ...patch })
    expect(line({})).toBe('Salió el 28 de julio de 2014 en Steam.')
    expect(
      line({ state: 'proximamente', releaseDate: '2027-04-01', releasePrecision: 'trimestre' })
    ).toBe('Sale en el segundo trimestre de 2027 en Steam.')
    expect(line({ state: 'proximamente', releasePrecision: 'mes' })).toBe(
      'Sale en julio de 2014 en Steam.'
    )
    expect(line({ state: 'proximamente', releaseDate: null })).toMatch(/no tiene fecha/)
    expect(line({ releaseDate: null })).toBe('')
  })
})

// Grabación del 25/12/2026: seis toques seguidos sobre las capturas de una ficha y no pasaba nada.
describe('las capturas se abren a pantalla completa', () => {
  const shot = (kind: 'desktop' | 'mobile') => ({
    kind,
    src: `/api/apps-hechas/shot/firmauy/${kind}-0123456789ab.webp`,
    w: 1280,
    h: 800,
    alt: `Captura ${kind}`,
  })

  it('en el orden de la página, aunque la base las traiga al revés', () => {
    const photos = appsHechasViewerPhotos(app({ shots: [shot('mobile'), shot('desktop')] }), [])
    expect(photos.map(photo => photo.alt)).toEqual(['Captura desktop', 'Captura mobile'])
    expect(photos[0]).toMatchObject({
      sourceName: 'FirmaUY',
      sourceUrl: 'https://pypi.org/project/firmauy/',
    })
    expect(appsHechasViewerPhotos(app({ shots: [shot('mobile')] }), [])).toHaveLength(1)
    expect(appsHechasViewerPhotos(app({ shots: [] }), [])).toEqual([])
  })

  it('con el archivo grande de Steam y no la miniatura', () => {
    const photos = appsHechasViewerPhotos(app({ steam: { id: '2466990' } }), [
      { src: 'https://shared.akamai.steamstatic.com/a/ss_1.600x338.jpg?t=17', alt: 'Captura 1' },
    ])
    expect(photos).toEqual([
      {
        url: 'https://shared.akamai.steamstatic.com/a/ss_1.jpg?t=17',
        alt: 'Captura 1',
        sourceName: 'Steam',
        sourceUrl: 'https://store.steampowered.com/app/2466990/',
      },
    ])
  })
})
