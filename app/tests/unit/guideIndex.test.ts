import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import en from '../../i18n/locales/json/en.json'
import es from '../../i18n/locales/json/es.json'
import pt from '../../i18n/locales/json/pt.json'
import { LINK_AREAS } from '../../utils/engagementMeasurement'
import { guideHubs } from '../../utils/guideHubs'
import {
  GUIDE_MOST_READ,
  GUIDE_ORDER_MAX_AGE_DAYS,
  GUIDE_SEARCH_MAX,
  NO_READ_ORDER,
  filterGuideRows,
  groupGuideRowsByMonth,
  guideIndexQuery,
  guideIndexRows,
  guideReadOrder,
  guideThemes,
  mostReadGuideRows,
  normalizeSearch,
  parseGuideIndexQuery,
  sortGuideRows,
  type GuideIndexRow,
} from '../../utils/guideIndex'
import { guides } from '../../utils/guides'
import { RECOMMENDATION_AREAS } from '../../utils/recommendationExposure'

const APP = join(dirname(fileURLToPath(import.meta.url)), '../..')
const row = (
  slug: string,
  updatedAt: string,
  over: Partial<GuideIndexRow> = {}
): GuideIndexRow => ({
  slug,
  title: slug,
  description: '',
  updatedAt,
  theme: '',
  themeLabel: '',
  ...over,
})

describe('guideReadOrder: el orden «más leídas» que la página puede usar', () => {
  const now = Date.parse('2026-12-03T12:00:00Z')
  const doc = { asOf: '2026-12-02T10:51:01.500Z', guideOrder: ['una-guia', 'otra-guia'] }

  it('devuelve el orden y su fecha cuando el dato es de hoy o de ayer', () => {
    expect(guideReadOrder(doc, now)).toEqual({ asOf: doc.asOf, order: ['una-guia', 'otra-guia'] })
  })

  it('un dato viejo no es un ranking: pasado el plazo no hay orden', () => {
    const late = Date.parse(doc.asOf) + GUIDE_ORDER_MAX_AGE_DAYS * 86_400_000 + 1
    expect(guideReadOrder(doc, late)).toBe(NO_READ_ORDER)
    expect(guideReadOrder(doc, late - 2)).not.toBe(NO_READ_ORDER)
  })

  it('ausente, mal formado o vacío es "no hay orden"', () => {
    for (const bad of [
      null,
      undefined,
      'texto',
      {},
      { asOf: doc.asOf },
      { asOf: 'no es una fecha', guideOrder: ['una-guia'] },
      { asOf: doc.asOf, guideOrder: 'una-guia' },
      { asOf: doc.asOf, guideOrder: [] },
      { asOf: doc.asOf, guideOrder: [3, null, '/guias/x', 'Con Mayúscula'] },
    ])
      expect(guideReadOrder(bad, now), JSON.stringify(bad)).toBe(NO_READ_ORDER)
  })

  it('descarta lo que no es un slug y lo repetido', () => {
    expect(
      guideReadOrder({ asOf: doc.asOf, guideOrder: ['a', 'b', 'a', 7, '../x', 'c-d'] }, now).order
    ).toEqual(['a', 'b', 'c-d'])
  })
})

describe('los temas del filtro salen de los temas del sitio', () => {
  const themes = guideThemes(guideHubs)

  it('uno por tema, con nombre corto único y su cantidad de guías', () => {
    expect(themes).toHaveLength(guideHubs.length)
    expect(new Set(themes.map(theme => theme.label)).size).toBe(themes.length)
    for (const theme of themes) {
      expect(theme.label.trim(), theme.slug).not.toBe('')
      expect(theme.label.length, theme.label).toBeLessThanOrEqual(24)
      expect(theme.count, theme.slug).toBeGreaterThan(0)
    }
  })

  it('van del que más guías tiene al que menos', () => {
    const counts = themes.map(theme => theme.count)
    expect(counts).toEqual([...counts].sort((a, b) => b - a))
  })
})

describe('las filas del índice', () => {
  const rows = guideIndexRows(guides, guideHubs)

  it('una por guía del catálogo, con lo que la lista muestra', () => {
    expect(rows).toHaveLength(guides.length)
    expect(new Set(rows.map(r => r.slug)).size).toBe(rows.length)
    for (const r of rows) {
      expect(r.title, r.slug).not.toBe('')
      expect(r.description, r.slug).not.toBe('')
      expect(r.updatedAt, r.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('cada guía lleva el tema al que pertenece, o ninguno', () => {
    const inHubs = guideHubs.reduce((n, hub) => n + hub.guideSlugs.length, 0)
    expect(rows.filter(r => r.theme).length).toBe(inHubs)
    for (const r of rows) expect(Boolean(r.theme), r.slug).toBe(Boolean(r.themeLabel))
  })

  it('no carga el cuerpo de la guía', () => {
    expect(Object.keys(rows[0]!).sort()).toEqual([
      'description',
      'slug',
      'theme',
      'themeLabel',
      'title',
      'updatedAt',
    ])
  })
})

describe('buscar y filtrar', () => {
  const rows = [
    row('prescripcion', '2026-09-13', {
      title: 'Una deuda exigible prescribe a 10 años',
      description: 'La acción personal prescribe a los diez años.',
      theme: 'deudas',
      themeLabel: 'Deudas y crédito',
    }),
    row('shein', '2026-11-20', {
      title: 'Comprar en Shein desde Uruguay',
      description: 'Shein envía directo.',
      theme: 'aduana',
      themeLabel: 'Importar y aduana',
    }),
    row('propinas', '2026-06-20', { title: 'Propinas en Uruguay', description: 'Cuánto se deja.' }),
  ]

  it('no distingue tildes, mayúsculas ni espacios de más', () => {
    expect(normalizeSearch('  PRESCRIPCIÓN   de deudas ')).toBe('prescripcion de deudas')
    expect(filterGuideRows(rows, { q: 'ACCION personal', tema: '' }).map(r => r.slug)).toEqual([
      'prescripcion',
    ])
  })

  it('busca en el título, la bajada y el nombre del tema, y exige todas las palabras', () => {
    expect(filterGuideRows(rows, { q: 'aduana', tema: '' }).map(r => r.slug)).toEqual(['shein'])
    expect(filterGuideRows(rows, { q: 'envia directo', tema: '' }).map(r => r.slug)).toEqual([
      'shein',
    ])
    expect(filterGuideRows(rows, { q: 'shein bitcoin', tema: '' })).toEqual([])
  })

  it('un tema deja sólo sus guías, y una guía sin tema sólo aparece en «todas»', () => {
    expect(filterGuideRows(rows, { q: '', tema: 'deudas' }).map(r => r.slug)).toEqual([
      'prescripcion',
    ])
    expect(filterGuideRows(rows, { q: '', tema: '' })).toHaveLength(3)
  })
})

describe('los dos órdenes', () => {
  const rows = [
    row('junio', '2026-06-16'),
    row('leida-2', '2026-07-18'),
    row('nueva-sin-visitas', '2026-12-01'),
    row('leida-1', '2026-09-13'),
    row('vieja-sin-visitas', '2026-06-20'),
  ]

  it('más leídas: primero el orden por visitas y después lo que nadie leyó, por fecha', () => {
    expect(sortGuideRows(rows, 'leidas', ['leida-1', 'leida-2']).map(r => r.slug)).toEqual([
      'leida-1',
      'leida-2',
      'nueva-sin-visitas',
      'vieja-sin-visitas',
      'junio',
    ])
  })

  it('más recientes: de la última a la primera', () => {
    expect(sortGuideRows(rows, 'recientes', ['leida-1']).map(r => r.slug)).toEqual([
      'nueva-sin-visitas',
      'leida-1',
      'leida-2',
      'vieja-sin-visitas',
      'junio',
    ])
  })

  it('sin orden por visitas, «más leídas» también ordena por fecha', () => {
    expect(sortGuideRows(rows, 'leidas', [])[0]!.slug).toBe('nueva-sin-visitas')
  })

  it('no reordena el arreglo que recibe', () => {
    const before = rows.map(r => r.slug)
    sortGuideRows(rows, 'recientes', [])
    expect(rows.map(r => r.slug)).toEqual(before)
  })

  it('por fecha se agrupa por mes', () => {
    const groups = groupGuideRowsByMonth(sortGuideRows(rows, 'recientes', []))
    expect(groups.map(g => [g.month, g.rows.length])).toEqual([
      ['2026-12', 1],
      ['2026-09', 1],
      ['2026-07', 1],
      ['2026-06', 2],
    ])
  })
})

describe('el estado viaja en la URL', () => {
  const themes = ['deudas', 'aduana']

  it('lee tema, búsqueda y orden, y descarta lo que no conoce', () => {
    expect(
      parseGuideIndexQuery({ tema: 'deudas', q: 'tope', orden: 'recientes' }, themes, true)
    ).toEqual({ q: 'tope', tema: 'deudas', orden: 'recientes' })
    expect(parseGuideIndexQuery({ tema: 'no-existe', orden: 'raro' }, themes, true)).toEqual({
      q: '',
      tema: '',
      orden: 'leidas',
    })
    expect(parseGuideIndexQuery({ q: ['uno', 'dos'], tema: ['aduana'] }, themes, true).q).toBe(
      'uno'
    )
    expect(parseGuideIndexQuery({ q: 'x'.repeat(200) }, themes, true).q).toHaveLength(
      GUIDE_SEARCH_MAX
    )
  })

  it('sin orden por visitas el único orden es por fecha', () => {
    expect(parseGuideIndexQuery({}, themes, false).orden).toBe('recientes')
    expect(guideIndexQuery({ q: '', tema: '', orden: 'recientes' }, false)).toEqual({})
  })

  it('el índice sin filtros no lleva query, y un filtro se puede reabrir', () => {
    expect(guideIndexQuery({ q: '  ', tema: '', orden: 'leidas' }, true)).toEqual({})
    const state = { q: 'deuda', tema: 'deudas', orden: 'recientes' as const }
    const query = guideIndexQuery(state, true)
    expect(query).toEqual({ q: 'deuda', tema: 'deudas', orden: 'recientes' })
    expect(parseGuideIndexQuery(query, themes, true)).toEqual(state)
  })
})

describe('las más leídas al pie de cada guía', () => {
  const rows = ['a', 'b', 'c', 'd', 'e', 'f'].map(slug => row(slug, '2026-11-01'))
  const order = ['c', 'no-es-una-guia', 'a', 'f', 'e', 'b', 'd']

  it('toma las primeras del orden por visitas, sin la que se está leyendo', () => {
    expect(mostReadGuideRows(rows, order, 'a', GUIDE_MOST_READ).map(r => r.slug)).toEqual([
      'c',
      'f',
      'e',
      'b',
    ])
    expect(mostReadGuideRows(rows, order, 'z', 2).map(r => r.slug)).toEqual(['c', 'a'])
  })

  it('sin orden por visitas no hay bloque: una lista por fecha bajo ese título mentiría', () => {
    expect(mostReadGuideRows(rows, [], 'a', GUIDE_MOST_READ)).toEqual([])
  })

  it('la guía lo dibuja con su propia área de medición y enlaza al índice', () => {
    const guide = readFileSync(join(APP, 'pages/guias/[slug].vue'), 'utf8')
    expect(guide).toContain("'/api/guides-most-read'")
    expect(guide).toContain('data-link-area="guide_most_read"')
    expect(guide).toMatch(/guide-most-read[\s\S]*localePath\('\/guias'\)/)
    expect(LINK_AREAS).toContain('guide_most_read')
    expect(RECOMMENDATION_AREAS).toContain('guide_most_read')
  })

  it('el índice y la guía listan las guías con el mismo componente', () => {
    const index = readFileSync(join(APP, 'pages/guias/index.vue'), 'utf8')
    const guide = readFileSync(join(APP, 'pages/guias/[slug].vue'), 'utf8')
    expect(index).toContain('<GuideRowList')
    expect(guide).toContain('<GuideRowList')
  })
})

describe('la página del índice', () => {
  const page = readFileSync(join(APP, 'pages/guias/index.vue'), 'utf8')

  it('pide las filas al servidor y no importa el catálogo de guías', () => {
    // `utils/guides.ts` son 1,6 MB de fuente: importarlo acá lo mandaba entero al navegador.
    // Esto sólo mira lo ESCRITO. Lo que Nuxt agrega solo (y agregó: un parámetro llamado `guides`)
    // lo vigila guideIndexBrowser.test.ts, sobre el módulo compilado.
    expect(page).toContain("'/api/guides-index'")
    expect(page).not.toMatch(/from\s+'~\/utils\/guides'/)
    expect(page).not.toMatch(/from\s+'~\/utils\/guideHubs'/)
  })

  it('una URL con filtro no se indexa y la canónica es la del índice', () => {
    expect(page).toContain("'noindex, follow'")
    expect(page).toContain("const canonicalUrl = 'https://cambio-uruguay.com/guias'")
  })

  it('los tres idiomas escritos a mano traen los mismos mensajes', () => {
    const keys = Object.keys(es.guias).sort()
    expect(Object.keys(en.guias).sort()).toEqual(keys)
    expect(Object.keys(pt.guias).sort()).toEqual(keys)
    for (const used of page.matchAll(/t\('guias\.([a-zA-Z]+)'/g))
      expect(keys, `guias.${used[1]}`).toContain(used[1])
  })
})
