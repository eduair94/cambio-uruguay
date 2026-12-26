import { describe, expect, it } from 'vitest'
import {
  IMPACT_SECTION,
  NOTA_TOPICS,
  costChange,
  notaInternalLinks,
  notaPage,
  parseNota,
  type Nota,
} from '../../utils/actualidad'
import type { CostRow } from '../../utils/contentBlocks'
import { notaFeedItems } from '../../utils/publicFeedItems'
import { pageJsonLd } from '../../utils/pageSeo'
import { TWEET_LIMIT, notaXItem, tweetLength } from '../../utils/xPosts'

// Articles are published without a build, so these rules are the only thing between a bad article
// and the site: every one of them is pinned here.

const NOW = new Date('2026-12-23T15:00:00Z')
const LONG = 'Una explicación con el detalle que hace falta para entender el cambio. '.repeat(20)

type Draft = Record<string, any>
const draft = (change: (nota: Draft) => void = () => {}): Draft => {
  const nota: Draft = {
    slug: 'suben-las-tarifas',
    topic: 'tarifas',
    title: 'Suben las tarifas: cuánto más pagás',
    description:
      'Las tarifas públicas suben desde el 1 de enero. Cuánto cambia cada plan y cuánto es por año.',
    h1: 'Suben las tarifas desde enero',
    lead: 'El aumento es de **4,2 %** promedio, según [la empresa](https://www.antel.com.uy/a).',
    verifiedAt: '2026-12-23',
    sections: [
      { id: 'que-paso', title: 'Qué pasó', blocks: [{ type: 'text', text: LONG.slice(0, 1190) }] },
      {
        id: IMPACT_SECTION,
        title: 'Cómo te afecta',
        blocks: [
          { type: 'text', text: 'Mirá también [la guía](/guias/horas-extra-en-uruguay?x=1).' },
          {
            type: 'calculator',
            rows: [{ id: 'fibra', label: 'Fibra', before: 1650, after: 1729 }],
          },
        ],
      },
    ],
    sources: [
      {
        label: 'Comunicado',
        url: 'https://www.antel.com.uy/a',
        publisher: 'Antel',
        kind: 'oficial',
        readAt: '2026-12-23',
      },
      {
        label: 'Nota',
        url: 'https://www.elobservador.com.uy/b',
        publisher: 'El Observador',
        kind: 'prensa',
        readAt: '2026-12-22',
      },
    ],
  }
  change(nota)
  return nota
}
const issuesOf = (change?: (nota: Draft) => void) => parseNota(draft(change), NOW).issues

describe('parseNota', () => {
  it('acepta una nota completa y descarta lo que no es del esquema', () => {
    const { nota, issues } = parseNota({ ...draft(), publishedAt: '1999-01-01', evil: 1 }, NOW)
    expect(issues).toEqual([])
    expect(nota).not.toHaveProperty('evil')
    expect(nota).not.toHaveProperty('publishedAt')
  })

  it.each<[string, (nota: Draft) => void, RegExp]>([
    ['un tema que no existe', n => (n.topic = 'toString'), /topic/],
    ['un slug con mayúsculas', n => (n.slug = 'Suben'), /slug/],
    ['HTML', n => (n.lead = '<script>x</script>'), /HTML/],
    [
      'HTML en una celda',
      n => {
        n.sections[0].blocks.push({
          type: 'table',
          caption: 'c',
          headers: [{ title: 'a' }, { title: 'b' }],
          rows: [['<img src=x>', 'b']],
        })
      },
      /HTML/,
    ],
    ['un enlace inseguro', n => (n.lead = '[x](javascript:1)'), /no es una ruta interna ni https/],
    ['un enlace a una red', n => (n.lead = '[x](https://uy.linkedin.com/a)'), /red social/],
    ['una red social como fuente', n => (n.sources[1].url = 'https://x.com/a/1'), /red social/],
    [
      'dos fuentes del mismo sitio',
      n => (n.sources[1].url = 'https://antel.com.uy/z'),
      /dos sitios/,
    ],
    ['dos medios sin fuente oficial', n => (n.sources[0].kind = 'prensa'), /tres medios/],
    ['sin la sección del impacto', n => (n.sections[1].id = 'otra'), /como-te-afecta/],
    ['datos revisados hace una semana', n => (n.verifiedAt = '2026-12-16'), /hace 7 días/],
    ['una revisión en el futuro', n => (n.verifiedAt = '2026-12-24'), /todavía no llegó/],
    ['un texto que es un titular', n => (n.sections[0].blocks[0].text = 'Corto.'), /titular/],
    ['un título que Google corta', n => (n.title = 'a'.repeat(70)), /título mide/],
    ['un bloque desconocido', n => (n.sections[0].blocks[0].type = 'html'), /no es un bloque/],
    [
      'una fila de otro largo',
      n => {
        n.sections[0].blocks.push({
          type: 'table',
          caption: 'c',
          headers: [{ title: 'a' }, { title: 'b' }, { title: 'c' }],
          rows: [['1', '2']],
        })
      },
      /2 celdas/,
    ],
    ['un precio que no es número', n => (n.sections[1].blocks[1].rows[0].after = '1729'), /número/],
    ['dos secciones con el mismo id', n => (n.sections[0].id = IMPACT_SECTION), /mismo id/],
    ['un tuit con dirección', n => (n.tweet = 'Mirá https://a.com'), /se agrega sola/],
  ])('rechaza %s', (_, change, message) => {
    expect(issuesOf(change).join('\n')).toMatch(message)
  })

  it('no se rompe con una entrada que no es una nota', () => {
    for (const raw of [null, undefined, 'x', [], {}, { sections: [null], sources: ['a'] }])
      expect(parseNota(raw, NOW).issues.length).toBeGreaterThan(0)
  })

  it('no confunde un sitio cuyo nombre termina como una red', () => {
    expect(issuesOf(n => (n.sources[1].url = 'https://www.netflix.com/a'))).toEqual([])
  })

  it('el día es el de Montevideo, no el de UTC', () => {
    // 23:30 del 23 en Montevideo ya es 24 en UTC.
    const night = new Date('2026-12-24T02:30:00Z')
    expect(
      parseNota(
        draft(n => (n.verifiedAt = '2026-12-24')),
        night
      ).issues.join()
    ).toMatch(/todavía no llegó/)
  })
})

const published = (change?: (nota: Draft) => void): Nota => ({
  ...parseNota(draft(change), NOW).nota,
  publishedAt: '2026-12-23T14:00:00.000Z',
  updatedAt: '2026-12-23T14:30:00.000Z',
  updates: [],
})

describe('la nota publicada', () => {
  it('junta los enlaces internos, sin query', () => {
    expect(notaInternalLinks(published())).toEqual(['/guias/horas-extra-en-uruguay'])
  })

  it('se declara como noticia con sus dos fechas', () => {
    const graph = pageJsonLd(notaPage(published()))['@graph'] as Record<string, unknown>[]
    const article = graph.find(node => node['@type'] === 'NewsArticle')
    expect(article).toMatchObject({
      datePublished: '2026-12-23T14:00:00.000Z',
      dateModified: '2026-12-23T14:30:00.000Z',
      image: 'https://cambio-uruguay.com/__og-image__/image/actualidad/suben-las-tarifas/og.png',
    })
  })

  it('una página sin fecha de publicación sigue siendo un artículo', () => {
    const page = { path: '/x', title: 'X', description: 'x', verifiedAt: '2026-12-22' }
    const graph = pageJsonLd(page)['@graph'] as Record<string, unknown>[]
    expect(graph.at(-1)).toMatchObject({ '@type': 'Article', dateModified: '2026-12-22' })
    expect(graph.at(-1)).not.toHaveProperty('datePublished')
  })

  it('el feed no lleva las marcas del texto y su guid es la dirección', () => {
    const [item] = notaFeedItems([published()])
    expect(item!.guid).toBe('https://cambio-uruguay.com/actualidad/suben-las-tarifas')
    expect(item!.contentHtml).not.toMatch(/\*\*|\]\(/)
  })

  it('cada tema tiene nombre e ícono', () => {
    for (const topic of Object.values(NOTA_TOPICS)) expect(topic.icon).toMatch(/^mdi-[a-z-]+$/)
  })
})

describe('notaXItem', () => {
  const tweeted = (text = 'Suben las tarifas desde enero.') => published(n => (n.tweet = text))

  it('sale una vez, dentro del día, y entra en el límite', () => {
    const item = notaXItem(tweeted('a'.repeat(250)), NOW)!
    expect(item.guid).toBe('cambio-uruguay-nota-suben-las-tarifas')
    expect(tweetLength(item.message)).toBeLessThanOrEqual(TWEET_LIMIT)
  })

  it('sin tuit, vieja o del futuro no sale', () => {
    expect(notaXItem(published(), NOW)).toBeNull()
    expect(notaXItem(tweeted(), new Date('2026-12-24T14:00:01Z'))).toBeNull()
    expect(notaXItem(tweeted(), new Date('2026-12-23T13:59:00Z'))).toBeNull()
  })
})

describe('costChange', () => {
  const rows: CostRow[] = [
    { id: 'fibra', label: 'Fibra', before: 1650, after: 1729 },
    { id: 'movil', label: 'Móvil', before: 635, after: 667 },
    { id: 'luz', label: 'Luz', pct: 4.6, example: 3000 },
  ]

  it('suma lo marcado y el porcentaje sobre lo que se paga', () => {
    expect(costChange(rows, { fibra: 1, movil: 0, luz: 3000 })).toEqual({ month: 217, year: 2604 })
  })

  it('lo vacío, lo negativo y lo que no es número valen cero', () => {
    expect(costChange(rows, { fibra: null, movil: -2, luz: Number.NaN })).toEqual({
      month: 0,
      year: 0,
    })
  })

  it('una baja da negativo', () => {
    expect(costChange([{ id: 'a', label: 'A', before: 100, after: 90 }], { a: 1 }).month).toBe(-10)
  })
})
