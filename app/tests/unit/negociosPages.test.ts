// Las cuatro páginas de /negocios-uruguay dibujadas en el servidor, con los componentes propios de verdad y
// Vuetify reducido a cajas: qué se lee con datos y sin ellos, qué se indexa y que el puntaje de Google no
// salga en los datos estructurados.
import * as vue from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useNegociosDirectory } from '../../composables/useNegociosDirectory'
import {
  type NegocioEntry,
  type NegociosSnapshot,
  negocioFicha,
  negocioZone,
  negociosHub,
  negociosList,
  negociosNormalizeQuery,
} from '../../utils/negocios'
import { NEGOCIO_RUBROS, negocioRubro } from '../../utils/negociosRubros'
import type { PageSeo } from '../../utils/pageSeo'
import { compileComponent, evaluateComponent } from './helpers/sfc'

const place = (index: number, patch: Partial<NegocioEntry> = {}): NegocioEntry => ({
  placeId: `place-${index}`,
  slug: `clinica-${index}`,
  name: `Clínica ${index}`,
  address: 'Bv. España 2488',
  locality: 'Montevideo',
  department: 'Montevideo',
  barrio: 'Pocitos',
  lat: -34.9 - index / 1000,
  lng: -56.15,
  rating: 4.7,
  reviews: 1234,
  closedForNow: false,
  website: `https://www.clinica${index}.com.uy`,
  instagram: null,
  facebook: null,
  hours: { open24: false, saturday: true, sunday: false, late: false, readAt: '2026-12-26' },
  services: [{ key: 'limpieza', from: 'sitio', quote: 'Hacemos limpieza dental' }],
  prices: [
    {
      service: 'limpieza',
      label: 'Limpieza',
      amount: 1500 + index,
      currency: 'UYU',
      kind: 'precio',
      quote: 'Limpieza $ 1.500',
      url: `https://www.clinica${index}.com.uy/precios`,
    },
  ],
  siteReadAt: '2026-12-26T10:00:00Z',
  seenAt: '2026-12-27T10:00:00Z',
  ...patch,
})
const doc: NegociosSnapshot = {
  key: 'dentistas',
  generatedAt: '2026-12-27T10:00:00Z',
  sweptAt: '2026-12-27T10:00:00Z',
  entries: [
    place(1),
    place(2),
    place(3),
    place(4),
    place(5, { slug: 'sin-datos', services: [], prices: [], website: null, siteReadAt: null }),
  ],
}
const dentistas = negocioRubro('dentistas')!
const hub = negociosHub(
  NEGOCIO_RUBROS,
  NEGOCIO_RUBROS.map(({ key }) => (key === doc.key ? doc : null))
)
const pocitos = negocioZone('pocitos')!

const slotsOf = (tag: string): vue.Component => ({
  inheritAttrs: false,
  setup:
    (_props, { slots }) =>
    () =>
      vue.h(
        tag,
        Object.values(slots).map(slot => slot?.({}))
      ),
})
const Link = {
  props: ['to', 'custom'],
  setup:
    (props: { to: string; custom?: string }, { slots }: { slots: vue.Slots }) =>
    () =>
      props.custom === undefined
        ? vue.h('a', { href: props.to }, slots.default?.())
        : slots.default?.({ href: props.to }),
}
/** Los enlaces de una lista de filas, por su dirección. */
const Rows = {
  inheritAttrs: false,
  props: ['items'],
  setup: (props: { items: { to: string; label: string }[] }) => () =>
    props.items.map(({ to, label }) => vue.h('a', { href: to }, label)),
}
const Table = {
  inheritAttrs: false,
  props: ['headers', 'items'],
  setup:
    (
      props: { headers: { key: string }[]; items: Record<string, unknown>[] },
      { slots }: { slots: vue.Slots }
    ) =>
    () =>
      props.items.map(item =>
        vue.h(
          'tr',
          props.headers.map(({ key }) =>
            vue.h('td', slots[`item.${key}`]?.({ item }) ?? String(item[key] ?? ''))
          )
        )
      ),
}

const OWN = {
  PageHead: 'PageHead',
  PageSection: 'PageSection',
  BulletList: 'BulletList',
  SurfaceCard: 'SurfaceCard',
  DirectoryBrowser: 'directory/Browser',
  DirectoryFilterFields: 'directory/FilterFields',
  DirectoryGoogleRating: 'directory/GoogleRating',
  DirectoryCardPhoto: 'directory/CardPhoto',
  DirectoryCardImage: 'directory/CardImage',
  DirectoryQuickLink: 'directory/QuickLink',
  NegociosCard: 'negocios/Card',
  NegociosContactButton: 'negocios/ContactButton',
  NegociosDirectory: 'negocios/Directory',
  NegociosResults: 'negocios/Results',
  NegociosListNotes: 'negocios/ListNotes',
  NegociosPriceRows: 'negocios/PriceRows',
}
const BOXES = [
  ...['Container', 'Alert', 'Btn', 'BtnToggle', 'Chip', 'Icon', 'Table', 'Select', 'TextField'].map(
    name => `V${name}`
  ),
  ...['VBreadcrumbs', 'ShareButtons', 'FaqSection', 'PageNextSteps', 'PageSources', 'EmptyResults'],
  ...[
    'ListingTopbar',
    'GoogleMapsMark',
    'RichText',
    'VSheet',
    'VCard',
    'DirectoryFilterPanel',
    'DirectoryToolbar',
  ],
  ...['DirectoryFilterChips', 'DirectoryManySelect', 'DirectoryResultsLoading'],
  ...['DirectoryMapBrowser', 'DirectoryPlaceMap', 'DirectoryGoogleLive', 'ListingSequenceNav'],
  ...['FeedEdge', 'FeedControls', 'DirectorySavedButton', 'DirectoryHiddenNotice'],
]

/** Un `.vue` con sus imports de `~/utils` de verdad. En el servidor, `import.meta.server` es cierto. */
async function load(path: string, globals: Record<string, unknown>) {
  const source = compileComponent(path, path).replaceAll('import.meta.server', 'true')
  const modules: Record<string, unknown> = {
    vuetify: { useDisplay: () => ({ mdAndUp: vue.ref(true), smAndDown: vue.ref(false) }) },
    'vuetify/components': { VPagination: slotsOf('nav') },
  }
  for (const [, name] of source.matchAll(/from ['"]~\/utils\/(\w+)['"]/g))
    modules[`~/utils/${name}`] = await import(`../../utils/${name}.ts`)
  return evaluateComponent(source, globals, modules)
}

async function render(
  page: string,
  {
    params = {},
    query = {},
    data,
    status,
  }: {
    params?: Record<string, string>
    query?: Record<string, string>
    data?: unknown
    status?: number
  }
) {
  let seo: PageSeo | undefined
  const answered: number[] = []
  const unavailable = vi.fn()
  const response = {
    data: vue.ref(data),
    error: vue.ref(status ? { statusCode: status } : null),
    pending: vue.ref(false),
  }
  const globals: Record<string, unknown> = {
    computed: vue.computed,
    useRoute: () => ({ params, query }),
    useAsyncData: () => response,
    useFetch: () => response,
    useLocalePath: () => (path: string) => path,
    useRouter: () => ({ replace: () => {} }),
    useTrack: () => () => {},
    useRelaxCounts: () => vue.ref([]),
    usePageWithinResults: () => {},
    usePageUnavailable: unavailable,
    useRequestEvent: () => ({}),
    setResponseStatus: (_event: unknown, code: number) => answered.push(code),
    useResponseHeader: () => vue.ref(''),
    usePageSeo: (build: () => PageSeo) => {
      seo = build()
      return { canonicalUrl: vue.ref(`https://cambio-uruguay.com${seo.path}`) }
    },
    defineI18nRoute: () => {},
    definePageMeta: () => {},
    createError: ({ statusCode }: { statusCode: number }) => new Error(String(statusCode)),
    useNegociosDirectory,
    ref: vue.ref,
    watch: vue.watch,
    useId: vue.useId,
    useI18n: () => ({ t: (key: string, { title = '' } = {}) => `${key} ${title}` }),
    useImageFallback: () => vue.ref(false),
    useListingNeighbors: () => ({ neighbors: vue.ref(null), trackStep: () => {} }),
    useInfiniteFeed: ({ items }: { items: () => unknown[] }) =>
      vue.reactive({ items: vue.computed(items), atStart: true, offset: 0 }),
    useDirectoryReview: () => ({
      savedCount: vue.ref(0),
      savedOpen: vue.ref(false),
      hidden: { has: () => false, items: vue.ref([]), remove: () => {}, clear: () => {} },
    }),
  }
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value)

  const app = vue.createSSRApp(await load(`pages/negocios-uruguay/${page}.vue`, globals))
  for (const [name, path] of Object.entries(OWN))
    app.component(name, await load(`components/${path}.vue`, globals))
  for (const name of BOXES) app.component(name, slotsOf('div'))
  app.component('NuxtLink', Link).component('LinkRows', Rows).component('FactTable', Table)
  // La vista rápida y el popup de contacto sólo existen después de tocar una tarjeta.
  for (const name of ['DirectoryReviewDialogs', 'LazyLeadWhatsappDialog'])
    app.component(name, { inheritAttrs: false, render: () => null })
  const warnings: string[] = []
  app.config.warnHandler = message => warnings.push(message)
  // Lo que una página tira al armarse (un 404) lo recibe Nuxt por acá.
  let failure: unknown
  app.config.errorHandler = error => (failure ??= error)
  const html = await renderToString(app)
  if (failure) throw failure
  expect(warnings).toEqual([])
  expect(html).not.toMatch(/undefined|NaN|\[object/)
  // Los puntajes son de Google: se muestran con su marca y nunca viajan como dato propio.
  expect(JSON.stringify(seo!.graph)).not.toMatch(/rating|review/i)
  const text = html
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('\u00A0', ' ')
    .replace(/\s+/g, ' ')
  return { html, text, seo: seo!, answered, unavailable }
}
const listOf = (query: Record<string, string> = {}, zone: typeof pocitos | null = null) =>
  negociosList(doc, dentistas, zone, negociosNormalizeQuery(dentistas, zone, query))

afterEach(() => vi.unstubAllGlobals())

describe('/negocios-uruguay', () => {
  it('enlaza sólo los rubros que ya tienen lista', async () => {
    const { html, text, seo } = await render('index', { data: hub })
    expect(html).toContain('href="/negocios-uruguay/dentistas"')
    expect(html).not.toContain('href="/negocios-uruguay/farmacias"')
    expect(text).toContain('5 en un departamento')
    expect(text.split('Estamos armando esta lista')).toHaveLength(NEGOCIO_RUBROS.length)
    expect(seo.robots).not.toContain('noindex')
  })

  it('sin la base enlaza todos y lo dice', async () => {
    const { html, unavailable } = await render('index', { data: undefined })
    for (const { key } of NEGOCIO_RUBROS) expect(html).toContain(`href="/negocios-uruguay/${key}"`)
    expect(html).toContain('No pudimos leer cuántos hay')
    expect(unavailable).toHaveBeenCalledWith(true, { keepStatus: true })
  })
})

describe('/negocios-uruguay/<rubro>', () => {
  it('trae las tarjetas, los precios publicados y el enlace a cuánto cobra un dentista', async () => {
    const { html, text, seo } = await render('[rubro]/index', {
      params: { rubro: 'dentistas' },
      data: listOf(),
    })
    expect(html.match(/data-testid="negocio-card"/g)).toHaveLength(5)
    expect(html).toContain('href="/negocios-uruguay/dentistas/local/clinica-1"')
    expect(html).toContain('href="/precios-dentista-uruguay"')
    expect(text).toContain('Limpieza 4 $ 1.501 $ 1.504')
    expect(text).toContain('Encontramos algún servicio escrito en 4 de 5')
    expect(seo.robots).not.toContain('noindex')
  })

  it('una búsqueda se sigue pero no se indexa', async () => {
    const query = { servicio: 'limpieza' }
    const { html, seo } = await render('[rubro]/index', {
      params: { rubro: 'dentistas' },
      query,
      data: listOf(query),
    })
    expect(html.match(/data-testid="negocio-card"/g)).toHaveLength(4)
    expect(seo.robots).toBe('noindex, follow')
  })

  it('sin la base se dibuja igual', async () => {
    const { text, unavailable } = await render('[rubro]/index', { params: { rubro: 'dentistas' } })
    expect(text).toContain('No pudimos cargar la lista en este momento')
    expect(unavailable).toHaveBeenCalledWith(true, { keepStatus: true })
  })

  it('un rubro que nunca se leyó lo dice, no se indexa y los demás no lo enlazan', async () => {
    const peluquerias = NEGOCIO_RUBROS.find(({ key }) => key === 'peluquerias')!
    const published = ['dentistas', 'farmacias']
    const empty = negociosList(
      null,
      peluquerias,
      null,
      negociosNormalizeQuery(peluquerias, null, {}),
      published
    )
    const { html, text, seo } = await render('[rubro]/index', {
      params: { rubro: 'peluquerias' },
      data: empty,
    })
    expect(text).toContain('Estamos armando esta lista')
    expect(text).not.toContain('No pudimos cargar la lista')
    expect(seo.robots).toBe('noindex, follow')
    expect(html).toContain('href="/negocios-uruguay/farmacias"')
    expect(html).not.toContain('href="/negocios-uruguay/opticas"')
  })

  it('un rubro que no existe es un 404', async () => {
    await expect(render('[rubro]/index', { params: { rubro: 'abogados' } })).rejects.toThrow('404')
  })
})

describe('/negocios-uruguay/<rubro>/<zona>', () => {
  const zona = (slug: string, data?: unknown) =>
    render('[rubro]/[zona]', { params: { rubro: 'dentistas', zona: slug }, data })

  it('se indexa con cuatro negocios o más', async () => {
    const { text, seo } = await zona('pocitos', listOf({}, pocitos))
    expect(text).toContain('Dentistas en Pocitos')
    expect(seo.robots).not.toContain('noindex')
    const cerro = negocioZone('cerro')!
    expect((await zona('cerro', listOf({}, cerro))).seo.robots).toBe('noindex, follow')
  })

  it('una zona que no está en la lista es un 404', async () => {
    await expect(zona('narnia')).rejects.toThrow('404')
  })
})

describe('/negocios-uruguay/<rubro>/local/<slug>', () => {
  const ficha = (slug: string) =>
    render('[rubro]/local/[slug]', {
      params: { rubro: 'dentistas', slug },
      data: negocioFicha(doc, slug) ?? undefined,
      status: negocioFicha(doc, slug) ? undefined : 404,
    })

  it('muestra lo que dice el negocio con su frase, y los de cerca', async () => {
    const { html, text, seo, answered } = await ficha('clinica-1')
    expect(text).toContain('En su sitio: «Hacemos limpieza dental»')
    expect(text).toContain('«Limpieza $ 1.500»')
    expect(html.match(/data-testid="negocio-card"/g)).toHaveLength(4)
    expect(html).toContain('href="/contacto"')
    expect(seo.robots).not.toContain('noindex')
    expect(answered).toEqual([])
  })

  it('sin nada leído de su sitio no se indexa; la que no existe contesta 404', async () => {
    expect((await ficha('sin-datos')).seo.robots).toBe('noindex, follow')
    const gone = await ficha('no-esta')
    expect(gone.answered).toEqual([404])
    expect(gone.text).toContain('Este negocio no está en la lista')
  })
})
