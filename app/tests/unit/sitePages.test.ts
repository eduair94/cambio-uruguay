// Las páginas de cada tema por atención (/paginas, /paginas/<tema>): slugs, orden, nivel de
// atención, filtros y estado en la URL (utils/sitePages.ts).
import { describe, expect, it } from 'vitest'
import { PAGE_BLURBS } from '../../utils/pageBlurbs.generated'
import { NAV_SECTIONS } from '../../utils/siteNav'
import {
  NO_PAGE_ORDER,
  SECTION_SLUGS,
  attentionLevel,
  filterSitePages,
  pageReadOrder,
  parseSitePagesQuery,
  sectionBySlug,
  sitePageViews,
  sitePagesPath,
  sitePagesQuery,
  sortSitePages,
  type SitePageRow,
} from '../../utils/sitePages'

const NOW = Date.parse('2026-12-09T12:00:00Z')
const AS_OF = '2026-12-08T23:57:00Z'

const row = (to: string, title: string, extra: Partial<SitePageRow> = {}): SitePageRow => ({
  to,
  labelKey: title,
  icon: 'mdi-x',
  section: 'market',
  keywords: [],
  blurb: '',
  ...extra,
})

describe('slugs de los temas', () => {
  it('cada tema del menú tiene un slug propio, sin repetir', () => {
    const ids = NAV_SECTIONS.map(s => s.id)
    expect(Object.keys(SECTION_SLUGS).sort()).toEqual([...ids].sort())
    const slugs = Object.values(SECTION_SLUGS)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  })

  it('el slug vuelve a su tema y un tema desconocido va al índice', () => {
    for (const section of NAV_SECTIONS) {
      const path = sitePagesPath(section.id)
      expect(sectionBySlug(path.split('/').pop()!)?.id).toBe(section.id)
    }
    expect(sitePagesPath('nada')).toBe('/paginas')
    expect(sectionBySlug('nada')).toBeUndefined()
  })
})

describe('nivel de atención', () => {
  it('es el tramo del puesto en el sitio', () => {
    expect([1, 10, 11, 30, 31, 100, 101, 300, 301, 5000].map(attentionLevel)).toEqual([
      5, 5, 4, 4, 3, 3, 2, 2, 1, 1,
    ])
    expect(attentionLevel(null)).toBe(0)
    expect(attentionLevel(0)).toBe(0)
  })
})

describe('pageReadOrder', () => {
  it('usa pageOrder y las que suben, sin repetir ni aceptar basura', () => {
    const read = pageReadOrder(
      {
        asOf: AS_OF,
        pageOrder: ['/', '/pizarra', '/', 'sin-barra', 3, '/x?y=1'],
        rising: [{ path: '/pizarra' }],
      },
      NOW
    )
    expect(read).toEqual({ asOf: AS_OF, order: ['/', '/pizarra'], rising: ['/pizarra'] })
  })

  it('un documento anterior al campo cae a las 100 de `pages`', () => {
    const read = pageReadOrder({ asOf: AS_OF, pages: [{ path: '/a' }, { path: '/b' }] }, NOW)
    expect(read.order).toEqual(['/a', '/b'])
  })

  it('ausente, mal formado o de más de tres días es "sin orden"', () => {
    for (const doc of [null, 'x', {}, { asOf: 'nunca', pageOrder: ['/'] }, { asOf: AS_OF }]) {
      expect(pageReadOrder(doc, NOW), JSON.stringify(doc)).toBe(NO_PAGE_ORDER)
    }
    const stale = { asOf: '2026-12-01T00:00:00Z', pageOrder: ['/'] }
    expect(pageReadOrder(stale, NOW)).toBe(NO_PAGE_ORDER)
  })
})

describe('filas, filtros y orden', () => {
  const rows = [
    row('/c', 'Calculadora', { keywords: ['iva'] }),
    row('/a', 'Alquileres', { blurb: 'Garantía y depósito', section: 'housing' }),
    row('/b', 'Bancos'),
    row('/d', 'Dólar hoy'),
  ]
  const views = sitePageViews(
    rows,
    { ranks: { '/d': 1, '/a': 25, '/b': 140 }, rising: ['/b'] },
    r => r.labelKey
  )

  it('cada fila lleva su puesto real en el sitio, su nivel y si sube', () => {
    const byTo = Object.fromEntries(views.map(v => [v.to, v]))
    expect(byTo['/d']).toMatchObject({ siteRank: 1, level: 5, rising: false })
    expect(byTo['/a']).toMatchObject({ siteRank: 25, level: 4 })
    expect(byTo['/b']).toMatchObject({ siteRank: 140, level: 2, rising: true })
    expect(byTo['/c']).toMatchObject({ siteRank: null, level: 0 })
  })

  it('«más visitadas» va por puesto y deja al final las sin dato; «A–Z» por título', () => {
    expect(sortSitePages(views, 'visitas').map(v => v.to)).toEqual(['/d', '/a', '/b', '/c'])
    expect(sortSitePages(views, 'az').map(v => v.to)).toEqual(['/a', '/b', '/c', '/d'])
  })

  it('busca en título, bajada y palabras clave, sin tildes', () => {
    const q = (text: string) =>
      filterSitePages(views, { q: text, tema: '', nivel: 'todas' }).map(v => v.to)
    expect(q('garantia')).toEqual(['/a'])
    expect(q('IVA')).toEqual(['/c'])
    expect(q('dolar hoy')).toEqual(['/d'])
    expect(q('nada')).toEqual([])
  })

  it('filtra por tema, por las más visitadas y por las que suben', () => {
    const f = (patch: object) =>
      filterSitePages(views, { q: '', tema: '', nivel: 'todas', ...patch }).map(v => v.to)
    expect(f({ tema: 'housing' })).toEqual(['/a'])
    expect(f({ nivel: 'top' }).sort()).toEqual(['/a', '/d'])
    expect(f({ nivel: 'alza' })).toEqual(['/b'])
  })
})

describe('estado en la URL', () => {
  it('ida y vuelta, y la página sin filtros tiene la URL limpia', () => {
    const state = parseSitePagesQuery(
      { q: 'iva', tema: 'housing', nivel: 'alza', orden: 'az' },
      ['housing'],
      true
    )
    expect(state).toEqual({ q: 'iva', tema: 'housing', nivel: 'alza', orden: 'az' })
    expect(sitePagesQuery(state, true)).toEqual({
      q: 'iva',
      tema: 'housing',
      nivel: 'alza',
      orden: 'az',
    })
    expect(sitePagesQuery(parseSitePagesQuery({}, [], true), true)).toEqual({})
  })

  it('sin orden de visitas no hay nivel ni «más visitadas»: A–Z', () => {
    const state = parseSitePagesQuery({ nivel: 'top', orden: 'visitas' }, [], false)
    expect(state).toMatchObject({ nivel: 'todas', orden: 'az' })
    expect(sitePagesQuery(state, false)).toEqual({})
  })

  it('un tema que la página no filtra, o desconocido, se ignora', () => {
    expect(parseSitePagesQuery({ tema: 'housing' }, [], true).tema).toBe('')
    expect(parseSitePagesQuery({ tema: 'zzz' }, ['housing'], true).tema).toBe('')
  })
})

describe('bajadas de las tarjetas (utils/pageBlurbs.generated.ts)', () => {
  const routes = new Set(NAV_SECTIONS.flatMap(s => s.entries.map(e => e.to).filter(Boolean)))

  it('sólo de páginas del menú: una página que salió del menú no deja bajada huérfana', () => {
    for (const path of Object.keys(PAGE_BLURBS)) expect(routes.has(path), path).toBe(true)
  })

  it('cubren casi todo el menú (si baja, correr `npx jiti scripts/page-blurbs.ts --missing`)', () => {
    expect(Object.keys(PAGE_BLURBS).length / routes.size).toBeGreaterThan(0.9)
  })

  it('ninguna repite la cotización del momento', () => {
    expect(PAGE_BLURBS['/']).not.toMatch(/\$\s?\d/)
  })
})
