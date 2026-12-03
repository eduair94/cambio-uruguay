// Los feeds RSS públicos (/feeds/*.xml y /feeds/index.opml). Ver docs/app/RSS_FEEDS.md.
//
// Lo que se pinnea acá:
// - el XML es RSS 2.0 BIEN FORMADO (lo parsea un DOMParser estricto) aunque el texto traiga `&`,
//   `<`, `]]>` o caracteres de control, que es lo que deja sin feed a un lector sin avisar;
// - cada feed del registro tiene su route, su fila en la documentación y está en el OPML;
// - el `guid` de cada ítem es estable: no depende del título ni del resumen, que se corrigen;
// - el layout anuncia todos los feeds en el <head> sin arrastrar los armadores al bundle de entrada.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'

import {
  FEEDS_OPML_PATH,
  FEED_SITE,
  PUBLIC_FEEDS,
  feedById,
  feedChannel,
  feedDiscoveryLinks,
  feedOpmlOutlines,
  feedUrl,
} from '../../utils/publicFeeds'
import {
  blogFeedItems,
  montevideoNoon,
  newsletterFeedItems,
  siteChangeFeedItems,
  siteChangeKey,
  termometroFeedItems,
} from '../../utils/publicFeedItems'
import {
  cdata,
  escapeXml,
  latestItemDate,
  renderOpml,
  renderRss,
  stripInvalidXmlChars,
  type RssItem,
} from '../../utils/rss'
import { renderBlogMarkdown } from '../../utils/blogMarkdown'
import { SITE_CHANGES } from '../../utils/siteChangelog'

const APP = join(__dirname, '..', '..')
const REPO = join(APP, '..')

/** Parsea como XML estricto: un documento mal formado devuelve un `<parsererror>`. */
function parseXml(xml: string): Document {
  const doc = new new JSDOM('').window.DOMParser().parseFromString(xml, 'application/xml')
  const error = doc.getElementsByTagName('parsererror')[0]
  if (error) throw new Error(`XML mal formado: ${error.textContent}`)
  return doc
}

const NASTY = `A & B <script>alert(1)</script> "comillas" 'simples' ]]> fin${String.fromCharCode(0x01)}${String.fromCharCode(0xfffe)}`

function item(overrides: Partial<RssItem> = {}): RssItem {
  return {
    title: 'Título',
    link: 'https://cambio-uruguay.com/x',
    guid: 'https://cambio-uruguay.com/x',
    guidIsPermaLink: true,
    pubDate: new Date('2026-11-30T12:00:00Z'),
    description: 'Resumen',
    ...overrides,
  }
}

describe('utils/rss', () => {
  it('escapes the five XML special characters', () => {
    expect(escapeXml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&apos;')
  })

  it('drops characters XML 1.0 forbids, keeps tab/newline and valid surrogate pairs', () => {
    const c = String.fromCharCode
    expect(stripInvalidXmlChars(`a${c(0)}b${c(0x1f)}c${c(0xfffe)}d${c(0xffff)}`)).toBe('abcd')
    expect(stripInvalidXmlChars('a\tb\nc\rd')).toBe('a\tb\nc\rd')
    expect(stripInvalidXmlChars('dólar 💵')).toBe('dólar 💵')
    expect(stripInvalidXmlChars(`x${c(0xd83d)}y${c(0xdcb5)}z`)).toBe('xyz')
  })

  it('splits ]]> inside CDATA so the section cannot close early', () => {
    const doc = parseXml(`<a>${cdata('uno ]]> dos')}</a>`)
    expect(doc.documentElement.textContent).toBe('uno ]]> dos')
  })

  it('renders well-formed RSS 2.0 even with hostile text', () => {
    const xml = renderRss({
      title: NASTY,
      link: 'https://cambio-uruguay.com/?a=1&b=2',
      selfUrl: 'https://cambio-uruguay.com/feeds/x.xml',
      description: NASTY,
      language: 'es-UY',
      ttlMinutes: 60,
      imageUrl: 'https://cambio-uruguay.com/icon.png',
      items: [
        item({
          title: NASTY,
          description: NASTY,
          contentHtml: `<p>${NASTY}</p>`,
          categories: [NASTY],
        }),
      ],
    })
    const doc = parseXml(xml)
    expect(doc.documentElement.getAttribute('version')).toBe('2.0')
    const channel = doc.getElementsByTagName('channel')[0]!
    expect(channel.getElementsByTagName('link')[0]!.textContent).toBe(
      'https://cambio-uruguay.com/?a=1&b=2'
    )
    const it0 = doc.getElementsByTagName('item')[0]!
    expect(it0.getElementsByTagName('title')[0]!.textContent).toContain('<script>')
    expect(it0.getElementsByTagName('guid')[0]!.getAttribute('isPermaLink')).toBe('true')
    expect(
      it0.getElementsByTagNameNS('http://purl.org/rss/1.0/modules/content/', 'encoded')
    ).toHaveLength(1)
    expect(it0.getElementsByTagName('pubDate')[0]!.textContent).toBe(
      'Mon, 30 Nov 2026 12:00:00 GMT'
    )
  })

  it('lastBuildDate is the newest item, not "now", and is absent without items', () => {
    const items = [
      item({ pubDate: new Date('2026-11-01T00:00:00Z') }),
      item({ pubDate: new Date('2026-11-20T00:00:00Z') }),
    ]
    expect(latestItemDate(items)!.toISOString()).toBe('2026-11-20T00:00:00.000Z')
    const empty = renderRss({
      title: 't',
      link: 'https://a.test/',
      selfUrl: 'https://a.test/f.xml',
      description: 'd',
      language: 'es-UY',
      ttlMinutes: 60,
      items: [],
    })
    expect(empty).not.toContain('<lastBuildDate>')
    parseXml(empty)
  })

  it('renders well-formed OPML 2.0', () => {
    const doc = parseXml(
      renderOpml(
        'Feeds & cosas',
        [{ title: 'A & B', xmlUrl: 'https://a.test/f.xml?x=1&y=2', htmlUrl: 'https://a.test/' }],
        new Date('2026-12-01T00:00:00Z')
      )
    )
    const outline = doc.getElementsByTagName('outline')[0]!
    expect(outline.getAttribute('type')).toBe('rss')
    expect(outline.getAttribute('xmlUrl')).toBe('https://a.test/f.xml?x=1&y=2')
    expect(outline.getAttribute('text')).toBe('A & B')
  })
})

describe('the public feed registry', () => {
  it('has unique ids and paths of the form /feeds/<id>.xml', () => {
    expect(new Set(PUBLIC_FEEDS.map(f => f.id)).size).toBe(PUBLIC_FEEDS.length)
    for (const feed of PUBLIC_FEEDS) expect(feed.path).toBe(`/feeds/${feed.id}.xml`)
  })

  it('every feed and the OPML has its server route (no method suffix: GET and HEAD)', () => {
    for (const path of [...PUBLIC_FEEDS.map(f => f.path), FEEDS_OPML_PATH]) {
      const file = join(APP, 'server', 'routes', `${path.slice(1)}.ts`)
      expect(existsSync(file), file).toBe(true)
    }
  })

  it('no static file in public/ shadows a feed route (Nitro serves public/ first)', () => {
    for (const path of [...PUBLIC_FEEDS.map(f => f.path), FEEDS_OPML_PATH])
      expect(existsSync(join(APP, 'public', path.slice(1))), path).toBe(false)
  })

  it('every feed page is a real page', () => {
    for (const feed of PUBLIC_FEEDS) {
      const base = join(APP, 'pages', feed.page.slice(1))
      expect(existsSync(`${base}.vue`) || existsSync(join(base, 'index.vue')), feed.page).toBe(true)
    }
  })

  it('every feed is documented in docs/app/RSS_FEEDS.md', () => {
    const doc = readFileSync(join(REPO, 'docs', 'app', 'RSS_FEEDS.md'), 'utf8')
    for (const path of [...PUBLIC_FEEDS.map(f => f.path), FEEDS_OPML_PATH])
      expect(doc, path).toContain(`\`${path}\``)
  })

  it('the OPML and the <head> list every feed with absolute URLs', () => {
    expect(feedOpmlOutlines().map(o => o.xmlUrl)).toEqual(PUBLIC_FEEDS.map(feedUrl))
    const links = feedDiscoveryLinks()
    expect(links.map(l => l.href)).toEqual(PUBLIC_FEEDS.map(feedUrl))
    for (const link of links) {
      expect(link.type).toBe('application/rss+xml')
      expect(link.href.startsWith(`${FEED_SITE}/feeds/`)).toBe(true)
    }
  })

  it('the layout announces the feeds, importing only the light registry', () => {
    const layout = readFileSync(join(APP, 'layouts', 'default.vue'), 'utf8')
    expect(layout).toContain('feedDiscoveryLinks()')
    expect(layout).not.toContain('publicFeedItems')
    // El registro lo importa el layout: no puede arrastrar catálogos grandes al bundle de entrada.
    const registry = readFileSync(join(APP, 'utils', 'publicFeeds.ts'), 'utf8')
    const imports = [...registry.matchAll(/^import .* from '(.+)'$/gm)].map(m => m[1])
    expect(imports).toEqual(['./rss'])
    expect(registry).toMatch(/^import type /m)
  })

  it('feedChannel sorts newest first, drops invalid dates and caps at maxItems', () => {
    const feed = feedById('novedades')
    const items = Array.from({ length: feed.maxItems + 5 }, (_, i) =>
      item({ guid: `g${i}`, pubDate: new Date(Date.UTC(2026, 0, 1 + i)) })
    )
    items.push(item({ guid: 'bad', pubDate: new Date('nope') }))
    const channel = feedChannel(feed, items)
    expect(channel.items).toHaveLength(feed.maxItems)
    expect(channel.items[0]!.guid).toBe(`g${feed.maxItems + 4}`)
    expect(channel.items.some(i => i.guid === 'bad')).toBe(false)
    expect(channel.selfUrl).toBe(`${FEED_SITE}/feeds/novedades.xml`)
  })
})

describe('item builders', () => {
  it('blog: guid = permalink, full sanitized body, category label', () => {
    const [post] = blogFeedItems(
      [
        {
          slug: '2026-11-30-dolar-uruguay',
          date: '2026-11-30',
          category: 'dolar-uruguay',
          title: 'El dólar & el peso',
          summary: 'Resumen',
          createdAt: '2026-11-30T10:00:00.000Z',
          body: '## Hola\n\n**fuerte** [x](https://a.test)\n\n<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>',
        },
      ],
      renderBlogMarkdown
    )
    expect(post!.guid).toBe(`${FEED_SITE}/blog/2026-11-30-dolar-uruguay`)
    expect(post!.guidIsPermaLink).toBe(true)
    expect(post!.contentHtml).toContain('<h2>Hola</h2>')
    expect(post!.contentHtml).toContain('<strong>fuerte</strong>')
    expect(post!.contentHtml).not.toContain('<script')
    expect(post!.contentHtml).not.toContain('onerror')
    expect(post!.categories).toEqual(['El dólar y el peso en Uruguay'])
    expect(post!.pubDate.toISOString()).toBe('2026-11-30T10:00:00.000Z')
  })

  it('blog: without a body the item carries only the summary', () => {
    const [post] = blogFeedItems([
      {
        slug: '2026-11-30-dolar-global',
        date: '2026-11-30',
        category: 'dolar-global',
        title: 't',
        summary: 's',
        createdAt: 'no es una fecha',
      },
    ])
    expect(post!.contentHtml).toBeUndefined()
    // Sin marca de tiempo válida: el mediodía de Montevideo de su día.
    expect(post!.pubDate.toISOString()).toBe(montevideoNoon('2026-11-30').toISOString())
  })

  it('newsletter: rate table from the data, headlines only with http(s) links', () => {
    const [issue] = newsletterFeedItems([
      {
        date: '2026-11-30',
        title: 'Dólar en Uruguay a $40,10 — 30 de noviembre',
        summary: 'El dólar bajó.',
        createdAt: '2026-11-30T09:05:00.000Z',
        currencies: [
          { code: 'USD', bestSellRate: 40.1, changePct: -0.25, bestBuyHouse: 'Casa <A>' },
          { code: 'EUR', bestSellRate: 0, changePct: 0, bestBuyHouse: '' },
        ],
        news: [
          { title: 'Uno', link: 'https://n.test/1', source: 'Diario' },
          { title: 'Malo', link: 'javascript:alert(1)', source: '' },
        ],
      },
    ])
    expect(issue!.guid).toBe(`${FEED_SITE}/newsletter/2026-11-30`)
    expect(issue!.contentHtml).toContain('<td>Dólar</td>')
    expect(issue!.contentHtml).toContain('Casa &lt;A&gt;')
    expect(issue!.contentHtml).not.toContain('<td>Euro</td>')
    expect(issue!.contentHtml).toContain('https://n.test/1')
    expect(issue!.contentHtml).not.toContain('javascript:')
  })

  it('termómetro: one item per frozen month, guid = the month URL', () => {
    const [report] = termometroFeedItems([
      {
        month: '2026-11',
        generatedAt: '2026-12-02T13:40:00.000Z',
        dataAsOf: '2026-11-30',
        headlines: [
          {
            text: 'Los alquileres suben.',
            vertical: null,
            seriesKey: null,
            n: 1,
            ratePerMonth: 0,
            windowDays: 30,
            link: null,
          },
        ],
      },
    ])
    expect(report!.title).toBe('Termómetro de noviembre de 2026')
    expect(report!.guid).toBe(`${FEED_SITE}/termometro-del-mercado-uruguay/2026-11`)
    expect(report!.description).toBe('Los alquileres suben.')
  })

  it('novedades: stable non-permalink guid from date + title, link to the changed page', () => {
    const [change] = siteChangeFeedItems([
      {
        date: '2026-11-21',
        kind: 'arreglo',
        title: 'Elegir el destino, ¡tocando!',
        body: 'b',
        to: '/x',
      },
    ])
    expect(change!.guid).toBe('cambio-uruguay-novedad-2026-11-21-elegir-el-destino-tocando')
    expect(change!.guidIsPermaLink).toBe(false)
    expect(change!.link).toBe(`${FEED_SITE}/x`)
    expect(change!.title).toBe('Arreglo: Elegir el destino, ¡tocando!')
  })

  it('novedades: no two entries of the real changelog share a guid', () => {
    const keys = SITE_CHANGES.map(siteChangeKey)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('the real novedades feed is well-formed and every link points at the site', () => {
    const feed = feedById('novedades')
    const doc = parseXml(renderRss(feedChannel(feed, siteChangeFeedItems(SITE_CHANGES))))
    const links = [...doc.getElementsByTagName('item')].map(
      i => i.getElementsByTagName('link')[0]!.textContent!
    )
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) expect(link.startsWith(`${FEED_SITE}/`), link).toBe(true)
  })
})
