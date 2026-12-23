// La lista paginada que comparten /apps-hechas-en-uruguay y /juegos-hechos-en-uruguay: qué entra en
// cada una, los filtros con sus conteos, los órdenes y lo que dice el resumen.
import { describe, expect, it } from 'vitest'
import {
  APPS_HECHAS_FILTERS,
  APPS_HECHAS_PER_PAGE,
  appsHechasChips,
  appsHechasFaq,
  appsHechasFilterItems,
  appsHechasList,
  appsHechasNormalizeQuery,
  appsHechasPageCount,
  appsHechasQueryParams,
  appsHechasQueryWithout,
  appsHechasSummary,
  juegosHechosFaq,
} from '../../utils/appsHechasDirectory'
import type { HechaEnUyPublic } from '../../utils/appsHechasEnUruguay'
import { contentPageIssues } from '../../utils/contentPage'
import { JUEGOS_HECHOS_PAGE, JUEGOS_HECHOS_RELATED } from '../../utils/juegosHechos'

function app(id: string, patch: Partial<HechaEnUyPublic> = {}): HechaEnUyPublic {
  return {
    id,
    name: id,
    platforms: ['web'],
    category: 'plata',
    what: `Qué hace ${id}.`,
    tagline: `que hace ${id}`,
    uruguayBy: 'hilo',
    origin: 'x.',
    source: 'https://example.com/',
    verifiedAt: '2026-12-01',
    howItWorks: [],
    features: [],
    audience: '',
    priceKind: null,
    faq: [],
    sources: [],
    shots: [],
    stale: false,
    listedAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...patch,
  }
}

type Steam = NonNullable<HechaEnUyPublic['steamInfo']>

function game(
  id: string,
  studio: string | null,
  steam: (Partial<Omit<Steam, 'reviews'>> & { reviews?: number }) | null = null,
  patch: Partial<HechaEnUyPublic> = {}
): HechaEnUyPublic {
  return app(id, {
    category: 'juegos',
    genre: 'rol',
    platforms: ['windows'],
    priceKind: 'pago',
    ...(studio ? { publisher: `${studio}, según su web` } : {}),
    ...(steam
      ? {
          steam: { id: '1' },
          steamInfo: {
            state: 'disponible',
            releaseDate: '2024-01-01',
            releasePrecision: 'dia',
            isFree: false,
            listPriceUyu: 200,
            coverUrl: `https://img/${id}.jpg`,
            screenshots: [],
            checkedAt: '2026-12-23T00:00:00Z',
            ...steam,
            reviews: steam.reviews ? { count: steam.reviews, percentPositive: 90 } : null,
          },
        }
      : {}),
    ...patch,
  })
}

const ALL: HechaEnUyPublic[] = [
  app('ahivoy', { category: 'transporte', priceKind: 'gratis', what: 'Ómnibus en vivo.' }),
  app('cuentas', { priceKind: 'freemium', platforms: ['web', 'android'], android: { id: 'a.b' } }),
  app('biblio', { category: 'codigo-abierto', priceKind: 'codigo-abierto' }),
  game(
    'rush-uno',
    'Ironhide',
    { reviews: 900, releaseDate: '2014-07-28' },
    { genre: 'estrategia' }
  ),
  game('rush-dos', 'Ironhide', { reviews: 800 }, { genre: 'estrategia' }),
  game('isla', 'Pomelo', { reviews: 100, releaseDate: '2026-05-01' }),
  game('futuro', 'Hipocampo', { state: 'proximamente', releaseDate: '2027-06-01' }),
  game('truquito', null, null, { genre: 'cartas', priceKind: 'gratis', platforms: ['web'] }),
]

const list = (scope: 'apps' | 'juegos', raw: Record<string, unknown> = {}, all = ALL) =>
  appsHechasList(all, scope, appsHechasNormalizeQuery(scope, raw))
const ids = (response: { items: { id: string }[] }) => response.items.map(item => item.id)

describe('qué entra en cada lista', () => {
  it('los juegos van a la suya y el resto a la de apps', () => {
    expect(ids(list('apps'))).toEqual(['ahivoy', 'cuentas', 'biblio'])
    expect(list('juegos').matched).toBe(5)
    expect(list('apps').summary.games).toBe(5)
  })

  it('una tarjeta no lleva lo que es de la ficha', () => {
    const card = list('juegos', { q: 'isla' }).items[0]!
    expect(card).toMatchObject({
      studio: 'Pomelo',
      image: { src: 'https://img/isla.jpg', w: 460, h: 215 },
      steamInfo: { state: 'disponible', listPriceUyu: 200 },
    })
    for (const key of ['howItWorks', 'faq', 'sources', 'origin', 'shots'])
      expect(card).not.toHaveProperty(key)
  })
})

describe('buscar y filtrar', () => {
  it('busca sin tildes, por cada palabra y también por estudio', () => {
    expect(ids(list('apps', { q: 'omnibus VIVO' }))).toEqual(['ahivoy'])
    expect(list('juegos', { q: 'ironhide' }).matched).toBe(2)
    expect(list('juegos', { q: 'nada de esto' }).matched).toBe(0)
  })

  it('un filtro acepta varios valores, y código abierto cuenta como gratis', () => {
    expect(ids(list('apps', { precio: 'gratis,parte-paga' }))).toHaveLength(3)
    expect(ids(list('apps', { precio: 'gratis' }))).toEqual(['ahivoy', 'biblio'])
    expect(list('juegos', { tema: 'estrategia,cartas' }).matched).toBe(3)
  })

  it('un juego que no salió no tiene precio, y uno fuera de Steam ya se puede jugar', () => {
    expect(ids(list('juegos', { precio: 'pago' }))).not.toContain('futuro')
    expect(ids(list('juegos', { estado: 'proximamente' }))).toEqual(['futuro'])
    expect(ids(list('juegos', { estado: 'disponible' }))).toContain('truquito')
  })

  it('cada opción cuenta con los demás filtros puestos, no con el suyo', () => {
    const { facets } = list('juegos', { tema: 'estrategia', plataforma: 'windows' })
    expect(facets.tema).toEqual({ estrategia: 2, rol: 2 })
    expect(facets.plataforma).toEqual({ windows: 2 })
    const options = APPS_HECHAS_FILTERS.juegos[0]!.options
    expect(appsHechasFilterItems(options, facets.tema, 'cartas').map(i => i.title)).toEqual([
      'Estrategia (2)',
      'Rol (2)',
      'Cartas (0)',
    ])
  })
})

describe('el orden', () => {
  it('destacados reparte entre estudios antes de repetir uno', () => {
    expect(ids(list('juegos'))).toEqual(['rush-uno', 'isla', 'futuro', 'truquito', 'rush-dos'])
  })

  it('por reseñas, y por salida con los que no salieron al final', () => {
    expect(ids(list('juegos', { orden: 'resenas' })).slice(0, 3)).toEqual([
      'rush-uno',
      'rush-dos',
      'isla',
    ])
    const byRelease = ids(list('juegos', { orden: 'lanzamiento' }))
    expect(byRelease[0]).toBe('isla')
    expect(byRelease.slice(-2).sort()).toEqual(['futuro', 'truquito'])
  })
})

describe('las páginas', () => {
  const many = Array.from({ length: APPS_HECHAS_PER_PAGE * 2 + 3 }, (_, index) =>
    app(`app-${String(index).padStart(2, '0')}`)
  )

  it('corta de a una página, sin repetir ni saltear', () => {
    const pages = ['1', '2', '3'].map(pagina => list('apps', { pagina }, many))
    expect(pages.map(page => page.items.length)).toEqual([24, 24, 3])
    expect(new Set(pages.flatMap(ids)).size).toBe(many.length)
    expect(appsHechasPageCount(pages[0]!)).toBe(3)
  })

  it('una página que no existe es la última, y el índice las nombra a todas', () => {
    const last = list('apps', { pagina: '99' }, many)
    expect(last.page).toBe(3)
    expect(last.summary.index).toHaveLength(many.length)
  })
})

describe('la URL', () => {
  it('descarta lo que no es una opción y no escribe lo que ya es por defecto', () => {
    const query = appsHechasNormalizeQuery('apps', {
      q: '  gastos   compartidos ',
      tema: 'plata,juegos,cualquiera',
      estado: 'proximamente',
      orden: 'resenas',
      pagina: '-2',
    })
    expect(appsHechasQueryParams('apps', query)).toEqual({
      q: 'gastos compartidos',
      tema: 'plata',
    })
  })

  it('una ficha por filtro puesto, que al sacarla vuelve a la primera página', () => {
    const query = appsHechasNormalizeQuery('juegos', { tema: 'rol,terror', q: 'x', pagina: '2' })
    const chips = appsHechasChips('juegos', query)
    expect(chips.map(chip => chip.label)).toEqual(['«x»', 'Rol o Terror'])
    expect(appsHechasQueryWithout(query, chips[1]!.keys)).toMatchObject({
      tema: '',
      q: 'x',
      pagina: 1,
    })
  })
})

describe('las preguntas frecuentes salen de la lista', () => {
  it('apps: nombra tres por tema, cuenta el resto y no inventa «gratis»', () => {
    const extra = Array.from({ length: 5 }, (_, index) => app(`plata-${index}`))
    const faq = appsHechasFaq(appsHechasSummary([...ALL, ...extra], 'apps'))
    const answer = (id: string) => faq.find(item => item.id === id)!.answer
    expect(answer('que-apps')).toContain('plata-1, que hace plata-1; y 3 más.')
    expect(answer('que-apps')).not.toContain('plata-2')
    expect(answer('son-gratis')).toContain(
      'De las 8 de la lista: 2 son gratis; 1 tiene una parte paga; y 5 no publican un precio.'
    )
    expect(answer('y-los-juegos')).toContain('5 juegos')
  })

  it('juegos: el más reseñado, los que no salieron, y el truco sólo si sus fichas están', () => {
    const faq = juegosHechosFaq(appsHechasSummary(ALL, 'juegos'))
    expect(faq.find(item => item.id === 'mas-conocido')!.answer).toContain(
      'es rush-uno, de Ironhide: 900, el 90 % positivas.'
    )
    expect(faq.find(item => item.id === 'son-gratis')!.answer).toContain(
      '1 es gratis; 3 son de pago; y 1 todavía no salió'
    )
    expect(faq.some(item => item.id === 'truco-uruguayo')).toBe(false)
    const withTruco = [...ALL, game('retruco', 'Serbal Dev'), game('truqui', null)]
    expect(
      juegosHechosFaq(appsHechasSummary(withTruco, 'juegos')).some(i => i.id === 'truco-uruguayo')
    ).toBe(true)
  })

  it('son texto plano, con una pregunta entera, también sin fichas', () => {
    for (const apps of [ALL, []]) {
      const faqs = [
        ...appsHechasFaq(appsHechasSummary(apps, 'apps')),
        ...juegosHechosFaq(appsHechasSummary(apps, 'juegos')),
      ]
      for (const faq of faqs) {
        expect(faq.answer).not.toMatch(/https?:\/\/|<[a-z]|undefined|null/i)
        expect(faq.question.endsWith('?'), faq.id).toBe(true)
      }
    }
  })
})

describe('/juegos-hechos-en-uruguay', () => {
  it('su título, descripción, fuentes y enlaces entran en la vara de las páginas del kit', () => {
    expect(
      contentPageIssues({
        ...JUEGOS_HECHOS_PAGE,
        h1: 'Juegos hechos por uruguayos',
        eyebrow: 'LISTA',
        icon: 'mdi-gamepad-variant-outline',
        related: JUEGOS_HECHOS_RELATED,
      })
    ).toEqual([])
  })
})
