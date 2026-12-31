import * as bcuHistory from '../../utils/bcuHistory'
import * as format from '../../utils/format'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import { createUnhead, useHead, useSeoMeta } from '@unhead/vue'
import { createHead as createServerHead } from '@unhead/vue/server'
import * as dates from 'date-fns'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as attribution from '../../utils/attribution'
import * as markers from '../../utils/chartMoveMarkers'
import * as motion from '../../utils/motionPresets'
import * as currencies from '../../utils/currencyPages'
import * as faq from '../../utils/faqAnswers'
import * as canonical from '../../utils/historyCanonical'
import * as answer from '../../utils/rateAnswer'
import * as mirrors from '../../utils/rateMirrors'
import * as brandPage from '../../utils/casaBrandPage'
import * as howItWorks from '../../utils/casaHowItWorks'
import * as channels from '../../utils/exchangeChannel'
import * as detailMessages from '../../utils/historyDetailMessages'
import * as periodStorage from '../../utils/periodStorage'
import * as historySearch from '../../utils/historySearch'
import * as rateSeries from '../../utils/rateSeries'
import * as stats from '../../utils/rateStats'
import * as scenarioChart from '../../utils/scenarioChart'

const filename = resolve(__dirname, '../../pages/historico/[origin]/[currency]/[[type]].vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
const script = compileScript(descriptor, { id: 'historico-detail-head-test' })
const { outputText } = ts.transpileModule(script.content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
// The page imports its occasional Vuetify components itself (tests/unit/vuetifyLocalComponents.test.ts).
// Vuetify is not rendered here: any name resolves to an empty component.
const vuetifyComponents = new Proxy({}, { get: () => ({ render: () => null }) })
const scopes: vue.EffectScope[] = []
const mountedApps: vue.App[] = []
afterEach(() => {
  mountedApps.splice(0).forEach(app => app.unmount())
  scopes.splice(0).forEach(scope => scope.stop())
})

// A small host renderer exercises actual Vue lifecycle hooks without loading
// charts, external services or browser DOM. Unhead still uses its client path.
function createHostNode() {
  return { children: [] as any[], parent: null as any }
}
function removeHostNode(node: ReturnType<typeof createHostNode>) {
  if (node.parent) {
    const index = node.parent.children.indexOf(node)
    if (index >= 0) node.parent.children.splice(index, 1)
  }
  node.parent = null
}
const renderer = vue.createRenderer<any, any>({
  createElement: createHostNode,
  createText: createHostNode,
  createComment: createHostNode,
  insert(node, parent, anchor = null) {
    if (node.parent) removeHostNode(node)
    node.parent = parent
    const position = anchor ? parent.children.indexOf(anchor) : -1
    if (position < 0) parent.children.push(node)
    else parent.children.splice(position, 0, node)
  },
  remove: removeHostNode,
  parentNode: node => node.parent,
  nextSibling: node => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
  setText() {},
  setElementText() {},
  patchProp() {},
})

interface RecentChangeFixture {
  origin: string
  code: string
  type: string
  previousBuy: number
  previousSell: number
  buy: number
  sell: number
  buyChanged: boolean
  sellChanged: boolean
  observedAt: string
}

function setupHistory(
  type?: string,
  server = false,
  mount = false,
  options: {
    origin?: string
    currency?: string
    failureStatus?: 404 | 503
    /** What the rates API answers when it has no series: the page decides the status from it. */
    apiFailure?: { status: number; data?: object }
    evolution?: answer.EvolutionRow[]
    /** What `/api/rate-changes-recent` answers; the query it received is recorded in `fetchCalls`. */
    changes?: RecentChangeFixture[]
    /** What `/api/casa-profile/<casa>` answers, reduced to what the page reads. */
    profile?: { branches: { shown: unknown[] } }
    departments?: string[]
  } = {}
) {
  const fetchCalls: Array<{ url: string; options: Record<string, any> }> = []
  const event = { statusCode: 200 }
  const cacheControl = vue.ref('')
  const route = vue.reactive({
    params: { origin: options.origin ?? 'brou', currency: options.currency ?? 'usd', type },
    query: {},
  })
  // The actual client path in Unhead eagerly evaluates SEO getters. No DOM
  // rendering plugin is installed, so this exercises reactivity without a browser.
  const head = server ? createServerHead() : createUnhead({ document: {} as Document })
  const scope = vue.effectScope()
  scopes.push(scope)
  const imports: Record<string, unknown> = {
    '#imports': {
      useSeoMeta: (input: Parameters<typeof useSeoMeta>[0]) =>
        scope.run(() => useSeoMeta(input, { head })),
    },
    vue: mount ? vue : { ...vue, withAsyncContext: (fn: () => unknown) => [fn(), () => {}] },
    'vue-router': { useRoute: () => route, useRouter: () => ({ replace: vi.fn() }) },
    vuetify: {
      useTheme: () => ({
        current: vue.ref({
          colors: { link: '#1565c0', success: '#2e7d32', 'on-surface': '#212121' },
        }),
      }),
    },
    'vuetify/components': vuetifyComponents,
    'chart.js': { Chart: { register: vi.fn() } },
    'vue-chartjs': {},
    '~/components/analysis/MoveExplanation.vue': { default: {} },
    '~/components/analysis/ScenarioPanel.vue': { default: {} },
    '~/utils/scenarioChart': scenarioChart,
    'date-fns': dates,
    '~/utils/faqAnswers': faq,
    '~/utils/motionPresets': motion,
    '~/utils/chartMoveMarkers': markers,
    '~/utils/attribution': attribution,
    '~/utils/historyCanonical': canonical,
    '~/utils/rateMirrors': mirrors,
    '~/utils/casaBrandPage': brandPage,
    '~/utils/casaHowItWorks': howItWorks,
    '~/utils/rateStats': stats,
    '~/utils/rateSeries': rateSeries,
    '~/utils/exchangeChannel': channels,
    '~/utils/historyDetailMessages': detailMessages,
    '~/utils/periodStorage': periodStorage,
    '~/utils/historySearch': historySearch,
    '~/utils/currencyPages': currencies,
    '~/utils/rateAnswer': answer,
    '~/utils/bcuHistory': bcuHistory,
  }
  const context = {
    exports: {} as any,
    require: (name: string) => {
      if (name in imports) return imports[name]
      throw new Error(`Unexpected import: ${name}`)
    },
    useI18n: () => ({ t: (key: string) => key, locale: vue.ref('es') }),
    // Mirrors @nuxtjs/i18n `prefix_except_default`: the default locale keeps
    // the bare path, the others get their prefix — so the alternates the page
    // re-points on a folded variant can be asserted per locale.
    useLocalePath: () => (path: string, code?: string) =>
      code && code !== 'es' ? `/${code}${path}` : path,
    useApiService: () => ({
      getEvolutionData: async () => ({
        error: options.apiFailure ? { message: 'No data', ...options.apiFailure } : null,
        data: {
          evolution: options.evolution ?? [],
          localData: {
            name: options.origin === 'bcu' ? 'Banco Central del Uruguay' : 'BROU',
            departments: options.departments ?? [],
          },
          statistics: {
            buy: { current: 99, avg: 99, min: 99, max: 99, change: 0 },
            sell: { current: 99, avg: 99, min: 99, max: 99, change: 0 },
            dateRange: {
              start: '2026-03-14T03:00:00.000Z',
              end: '2026-09-14T03:00:00.000Z',
              periodMonths: 6,
            },
          },
        },
      }),
    }),
    useCasaProfile: async () => ({ data: vue.ref(options.profile ?? null) }),
    useLoading: () => ({ withLoading: (fn: () => unknown) => fn() }),
    useAIInsights: () => ({
      loading: vue.ref(false),
      error: vue.ref(null),
      insight: vue.ref(null),
    }),
    useFetch: async (url: string, fetchOptions: Record<string, unknown> = {}) => {
      fetchCalls.push({ url, options: fetchOptions })
      return { data: vue.ref({ items: [] }) }
    },
    // The proxy as the backend answers it: newest first, filtered by `type` when there is one
    // (an empty one included: that is the board), cut at `limit`.
    $fetch: async (url: string, fetchOptions: { query: Record<string, any> }) => {
      fetchCalls.push({ url, options: fetchOptions })
      const { type, limit } = fetchOptions.query
      const changes = (options.changes ?? [])
        .filter(change => type === undefined || change.type === type)
        .slice(0, limit)
      return { asOf: '2026-09-22T12:00:00.000Z', changes }
    },
    useLazyAsyncData: () => ({ data: vue.ref(null) }),
    useRequestEvent: () => (server ? event : undefined),
    setResponseStatus: (request: typeof event, status: number) => {
      request.statusCode = status
    },
    useResponseHeader: (name: string) => (name === 'cache-control' ? cacheControl : vue.ref('')),
    createError: (details: object) => Object.assign(new Error('History unavailable'), details),
    useAsyncData: async (_key: string, fetch: () => Promise<unknown>) => {
      const failure = options.failureStatus ? { statusCode: options.failureStatus } : null
      const { data, error } = failure
        ? { data: null, error: failure }
        : await fetch().then(
            data => ({ data, error: null }),
            error => ({ data: null, error })
          )
      return {
        data: vue.ref(data),
        error: vue.ref(error),
        pending: vue.ref(false),
        refresh: vi.fn(),
      }
    },
    onMounted: () => {},
    // The chart zoom (Chart.js plugin): nothing to zoom without a canvas.
    useChartZoom: () => ({
      chartRef: vue.shallowRef(null),
      zoomed: vue.ref(false),
      zoomOptions: {},
      reset: () => {},
      focus: () => {},
    }),
    // The scenario projection is fetched only when the reader switches it on: off in a render.
    useScenarioProjection: () => ({
      enabled: vue.ref(false),
      scenario: vue.shallowRef(null),
      status: vue.ref('idle'),
      excluded: vue.ref([]),
      available: vue.ref(false),
      activeEvents: vue.ref([]),
      fan: vue.ref([]),
      showing: vue.ref(false),
      toggleEvent: () => {},
    }),
    onBeforeMount: () => {},
    watch: () => {},
    // Auto-imported by Nuxt (no explicit `import` in the page, same as onMounted/
    // watch above), so it has to be exposed as a bare context global rather than
    // routed through the require() map like the explicitly-imported neighbours
    // below. Reuses the real implementation instead of re-deriving the mapping.
    dateLocale: format.dateLocale,
    useHead: (input: Parameters<typeof useHead>[0]) => scope.run(() => useHead(input, { head })),
    definePageMeta: () => {},
    defineOgImageComponent: () => {},
  }
  runInNewContext(outputText, context)
  const errors: unknown[] = []
  let setup: Promise<unknown>
  let unmount = () => {}
  if (mount) {
    const component = {
      ...context.exports.default,
      setup(props: unknown, setupContext: unknown) {
        setup = context.exports.default.setup(props, setupContext)
        return setup
      },
      render: () => null,
    }
    const app = renderer.createApp({
      render: () => vue.h(vue.Suspense, null, { default: () => vue.h(component) }),
    })
    app.config.errorHandler = error => errors.push(error)
    app.mount(createHostNode())
    mountedApps.push(app)
    unmount = () => {
      app.unmount()
      mountedApps.splice(mountedApps.indexOf(app), 1)
    }
  } else {
    setup = context.exports.default.setup({}, { expose: () => {} })
  }
  return { setup: setup!, route, head, errors, unmount, fetchCalls, event, cacheControl }
}

describe('historical detail failures', () => {
  it.each([true, false])(
    'opens the site’s 404 page for an unknown exchange house (SSR %s)',
    async server => {
      const { setup, event, cacheControl } = setupHistory(undefined, server, false, {
        failureStatus: 404,
      })
      await expect(setup.then(() => null)).rejects.toMatchObject({ statusCode: 404, fatal: true })
      if (server) {
        expect(event.statusCode).toBe(404)
        expect(cacheControl.value).toContain('no-store')
      }
    }
  )

  // /historico/brou/usd/zzz answered 503 for good: Search Console counts it as a server error.
  // A 404 without the API's own answer is Express before its routes exist (a restart): Google must come back.
  it.each([
    [{ status: 400 }, 404],
    [{ status: 404, data: { error: 'No historical data found', origin: 'brou' } }, 404],
    [{ status: 404 }, 503],
    [{ status: 500 }, 503],
  ])('turns the API’s %o into a %s', async (apiFailure, status) => {
    const { setup, event } = setupHistory('ZZZ', true, false, { apiFailure })
    await setup.then(
      () => null,
      () => null
    )
    expect(event.statusCode).toBe(status)
  })

  it('keeps the refresh action on the page during a temporary outage', async () => {
    const { setup, event } = setupHistory(undefined, true, false, { failureStatus: 503 })
    await expect(setup).resolves.toMatchObject({
      error: expect.objectContaining({ value: { statusCode: 503 } }),
      refresh: expect.any(Function),
    })
    expect(event.statusCode).toBe(503)
  })
})

describe('historical detail client metadata', () => {
  it.each([undefined, 'BILLETE'])(
    'initializes the canonical before client SEO getters run: %s',
    async type => {
      const { setup, head } = setupHistory(type)
      await expect(setup).resolves.toBeDefined()
      const tags = await head.resolveTags()
      const url = 'https://cambio-uruguay.com/historico/brou/usd'
      expect(tags.find(tag => tag.props.property === 'og:url')?.props.content).toBe(url)
      expect(tags.find(tag => tag.props.rel === 'canonical')?.props.href).toBe(url)
      const dataset = tags
        .filter(tag => tag.tag === 'script')
        .map(tag => JSON.parse(String(tag.innerHTML)))
        .find(item => item['@type'] === 'Dataset')
      expect(dataset.url).toBe(url)
    }
  )

  it('keeps SEO and structured URLs aligned after reactive route parameters change', async () => {
    const { setup, route, head } = setupHistory()
    await setup
    route.params.origin = 'itau'
    route.params.currency = 'eur'
    await vue.nextTick()
    const tags = await head.resolveTags()
    const url = 'https://cambio-uruguay.com/historico/itau/eur'
    expect(tags.find(tag => tag.props.property === 'og:url')?.props.content).toBe(url)
    expect(tags.find(tag => tag.props.rel === 'canonical')?.props.href).toBe(url)
  })

  it('preserves the same canonical and OG URL when the server resolves metadata after setup', async () => {
    const { setup, head } = setupHistory('BILLETE', true)
    await setup
    const tags = await head.resolveTags()
    const url = 'https://cambio-uruguay.com/historico/brou/usd'
    expect(tags.find(tag => tag.props.property === 'og:url')?.props.content).toBe(url)
    expect(tags.find(tag => tag.props.rel === 'canonical')?.props.href).toBe(url)
  })

  it('mounts and unmounts without cascading from SEO evaluation into head disposal errors', async () => {
    // P/N were Unhead's entry.dispose() after Q/O prevented the head entry from
    // being created. A setup-only check cannot exercise that second exception.
    const { setup, head, errors, unmount } = setupHistory('BILLETE', false, true)
    await setup
    await vue.nextTick()
    const tags = await head.resolveTags()
    expect(tags.find(tag => tag.props.property === 'og:url')?.props.content).toBe(
      'https://cambio-uruguay.com/historico/brou/usd'
    )
    unmount()
    await vue.nextTick()
    expect(errors).toEqual([])
    expect(await head.resolveTags()).toEqual([])
  })
})

const bcuRow = (day: string, type = 'BILLETE', buy = 40.2, sell = buy): answer.EvolutionRow => ({
  date: `${day}T03:00:00.000Z`,
  type,
  buy,
  sell,
})

describe('BCU reference presentation in the compiled page', () => {
  it('charts the preferred type, keeps all table types, and dates the last observation instead of the request', async () => {
    const rows = [bcuRow('2026-09-10'), bcuRow('2026-09-11'), bcuRow('2026-09-11', 'CABLE', 41, 42)]
    const { setup, head } = setupHistory(undefined, false, false, {
      origin: 'bcu',
      evolution: rows,
    })
    const page = (await setup) as any
    expect(page.answerFacts.value).toMatchObject({ buy: 40.2, sell: 40.2, asOf: rows[1].date })
    expect(page.bcuRows.value).toEqual(rows.slice(0, 2))
    expect(page.bcuType.value).toBe('BILLETE')
    expect(page.chartData.value.datasets).toHaveLength(1)
    expect(page.chartData.value.datasets[0].data).toEqual([40.2, 40.2])
    expect(page.tableData.value).toHaveLength(3)
    expect(page.headers.value.map((header: { key: string }) => header.key)).toEqual([
      'date',
      'reference',
      'type',
      'name',
    ])
    expect(page.answerSentence.value).not.toMatch(/hoy|no publicó|compra|venta/)
    expect(page.bcuScope.value).toContain('10/09/2026')
    expect(page.bcuScope.value).toContain('11/09/2026')
    page.selectedPeriod.value = 24 // the old payload remains until refresh resolves
    expect(page.bcuScope.value).toContain('10/09/2026')
    expect(page.bcuScope.value).not.toContain('24')
    const tags = await head.resolveTags()
    expect(tags.find(tag => tag.tag === 'title')?.textContent).toBe(
      'BCU Dólar: referencia e histórico'
    )
    expect(tags.find(tag => tag.props.name === 'description')?.props.content).toContain(
      '11/09/2026'
    )
    expect(tags.find(tag => tag.props.rel === 'canonical')?.props.href).toBe(
      'https://cambio-uruguay.com/historico/bcu/usd'
    )
    const dataset = tags
      .filter(tag => tag.tag === 'script')
      .map(tag => JSON.parse(String(tag.innerHTML)))
      .find(item => item['@type'] === 'Dataset')
    expect(dataset.variableMeasured.map((value: { name: string }) => value.name)).toEqual([
      'TCC',
      'TCV',
    ])
  })

  it('does not hide an earlier unequal pair when the latest reference is equal', async () => {
    const rows = [bcuRow('2026-09-10', 'BILLETE', 40.2001, 40.2002), bcuRow('2026-09-11')]
    const { setup } = setupHistory('billete', false, false, { origin: 'bcu', evolution: rows })
    const page = (await setup) as any
    expect(
      page.chartData.value.datasets.map((dataset: { label: string }) => dataset.label)
    ).toEqual(['TCC', 'TCV'])
    expect(page.chartData.value.datasets[0].data[0]).toBe(40.2001)
    expect(page.chartData.value.datasets[1].data[0]).toBe(40.2002)
    expect(page.periodRecords.value).toBeNull()
  })

  it('does not substitute aggregate statistics when an explicit BCU type has no observations', async () => {
    const { setup, head } = setupHistory('cable', true, false, {
      origin: 'bcu',
      evolution: [bcuRow('2026-09-11')],
    })
    const page = (await setup) as any
    expect(page.answerFacts.value).toBeNull()
    expect(page.bcuRows.value).toEqual([])
    expect(page.chartData.value.labels).toEqual([])
    expect(page.bcuExplanation.value).not.toContain('BEVSA')
    const tags = await head.resolveTags()
    expect(tags.find(tag => tag.props.name === 'description')?.props.content).not.toMatch(
      /99|14\/09|Última/
    )
  })
})

// Las cuatro puntas reales de /evolution/brou/USD?period=6 el 3/12/2026. La tarjeta «Venta Actual»
// decía 2,68 %: el eBROU de junio contra la pizarra de hoy. La pizarra subió 1,44 %.
describe('una casa con dos precios se mira de a uno', () => {
  const brou = [
    bcuRow('2026-06-03', 'EBROU', 39.65, 41.05),
    bcuRow('2026-06-03', '', 39.15, 41.55),
    bcuRow('2026-12-03', 'EBROU', 40.25, 41.65),
    bcuRow('2026-12-03', '', 39.75, 42.15),
  ]
  const open = async (options: Parameters<typeof setupHistory>[3] = {}, type?: string) => {
    const { setup } = setupHistory(type, false, false, { evolution: brou, ...options })
    return (await setup) as any
  }

  it('arranca en la pizarra, y todas las cifras son de la pizarra', async () => {
    const page = await open()
    expect(page.series.value).toEqual(['', 'EBROU'])
    expect(page.chartData.value.datasets.map((d: { label: string }) => d.label)).toEqual([
      'precioCompra',
      'precioVenta',
    ])
    expect(page.chartData.value.datasets[1].data).toEqual([41.55, 42.15])
    expect(page.stats.value.sell.current).toBe(42.15)
    expect(page.stats.value.sell.change).toBeCloseTo(1.44, 2)
    expect(page.stats.value.sell).toMatchObject({ min: 41.55, max: 42.15 })
    expect(page.stats.value.buy).toMatchObject({ min: 39.15, max: 39.75 })
    expect(page.answerFacts.value.changePct).toBe(1.44)
    expect(page.tableData.value.map((row: { sell: number }) => row.sell)).toEqual([42.15, 41.55])
  })

  it('al elegir eBROU cambia todo menos la descripción de la página', async () => {
    const { setup, head } = setupHistory(undefined, false, false, { evolution: brou })
    const page = (await setup) as any
    const description = async () =>
      (await head.resolveTags()).find(tag => tag.props.name === 'description')?.props.content
    const before = await description()
    page.pickedType.value = 'EBROU'
    await vue.nextTick()
    expect(page.chartData.value.datasets[1].data).toEqual([41.05, 41.65])
    expect(page.stats.value.sell.change).toBeCloseTo(1.46, 2)
    expect(page.answerFacts.value).toMatchObject({ sell: 41.65, buy: 40.25 })
    expect(page.isShownChange({ type: 'EBROU' })).toBe(true)
    expect(page.isShownChange({ type: '' })).toBe(false)
    expect(await description()).toBe(before)
  })

  it('una casa con un solo precio no ofrece elegir', async () => {
    const page = await open({ origin: 'prex', evolution: brou.filter(row => row.type === '') })
    expect(page.series.value).toEqual([''])
    expect(page.isShownChange({ type: '' })).toBe(true)
  })
})

describe('las pestañas son las que tienen contenido', () => {
  const values = (page: any) => page.tabs.value.map((item: { value: string }) => item.value)
  const tabsOf = async (options: Parameters<typeof setupHistory>[3]) =>
    values(await setupHistory(undefined, false, false, options).setup)

  it('con sucursales o con departamentos hay tres', async () => {
    const all = ['historico', 'como', 'sucursales']
    expect(await tabsOf({ profile: { branches: { shown: [{}] } } })).toEqual(all)
    expect(await tabsOf({ departments: ['MONTEVIDEO'] })).toEqual(all)
  })

  it('Prex no tiene sucursales y el BCU no es donde se cambia', async () => {
    expect(await tabsOf({ origin: 'prex' })).toEqual(['historico', 'como'])
    expect(await tabsOf({ origin: 'bcu', departments: ['MONTEVIDEO'] })).toEqual(['historico'])
  })
})

// Medido en producción el 2026-09-22 sobre /historico/brou/usd/ebrou: canónica al
// padre y siete `rel=alternate hreflang` (x-default incluido) hacia la variante
// misma. La página no puede borrarlos (unhead los deduplica por `id`), así que los
// re-apunta al grupo del padre con los mismos ids que emite el layout.
describe('una variante plegada re-apunta el hreflang al grupo del padre', () => {
  const byId = (tags: Array<{ tag: string; props: Record<string, unknown> }>) =>
    Object.fromEntries(
      tags
        .filter(tag => tag.tag === 'link' && tag.props.rel === 'alternate')
        .map(tag => [tag.props.id, [tag.props.hreflang, tag.props.href]])
    )

  it('emite los siete enlaces del layout con las URLs del padre, por idioma', async () => {
    const { setup, head } = setupHistory('ebrou', true)
    await setup
    const tags = await head.resolveTags()
    expect(byId(tags)).toEqual({
      'i18n-xd': ['x-default', 'https://cambio-uruguay.com/historico/brou/usd'],
      'i18n-alt-es': ['es', 'https://cambio-uruguay.com/historico/brou/usd'],
      'i18n-alt-es-ES': ['es-ES', 'https://cambio-uruguay.com/historico/brou/usd'],
      'i18n-alt-en': ['en', 'https://cambio-uruguay.com/en/historico/brou/usd'],
      'i18n-alt-en-US': ['en-US', 'https://cambio-uruguay.com/en/historico/brou/usd'],
      'i18n-alt-pt': ['pt', 'https://cambio-uruguay.com/pt/historico/brou/usd'],
      'i18n-alt-pt-PT': ['pt-PT', 'https://cambio-uruguay.com/pt/historico/brou/usd'],
    })
    // El defecto exacto: ninguno vuelve a la variante.
    for (const [, href] of Object.values(byId(tags))) expect(href).not.toContain('ebrou')
    expect(tags.find(tag => tag.props.rel === 'canonical')?.props.href).toBe(
      'https://cambio-uruguay.com/historico/brou/usd'
    )
  })

  it('la página base no toca los alternates: los deja al layout', async () => {
    const { setup, head } = setupHistory(undefined, true)
    await setup
    expect(byId(await head.resolveTags())).toEqual({})
  })

  it('la canónica ya no imprime `hid` como atributo', async () => {
    const { setup, head } = setupHistory('billete', true)
    await setup
    const canonical = (await head.resolveTags()).find(tag => tag.props.rel === 'canonical')
    expect(canonical?.props.hid).toBeUndefined()
    expect(canonical?.props.href).toBe('https://cambio-uruguay.com/historico/brou/usd')
  })
})

describe('últimos cambios de esta casa en esta moneda', () => {
  const change = (
    observedAt: string,
    over: Partial<RecentChangeFixture> = {}
  ): RecentChangeFixture => ({
    origin: 'brou',
    code: 'USD',
    type: '',
    previousBuy: 39.1,
    previousSell: 40.5,
    buy: 39.35,
    sell: 40.75,
    buyChanged: true,
    sellChanged: true,
    observedAt,
    ...over,
  })

  const recentCalls = (calls: Array<{ url: string; options: Record<string, any> }>) =>
    calls.filter(call => call.url === '/api/rate-changes-recent').map(call => call.options.query)
  const brou = [
    bcuRow('2026-09-21', '', 39, 41),
    bcuRow('2026-09-21', 'EBROU', 40, 41.5),
    bcuRow('2026-09-22', '', 39.1, 41.1),
    bcuRow('2026-09-22', 'EBROU', 40.1, 41.6),
  ]

  it('pide al proxy cacheado un pedido por precio, cada uno con su tipo', async () => {
    const variant = setupHistory('ebrou', false, false, {
      evolution: [bcuRow('2026-09-22', 'EBROU', 40, 41)],
    })
    await variant.setup
    expect(recentCalls(variant.fetchCalls)).toEqual([
      { origin: 'brou', code: 'USD', type: 'EBROU', limit: 8 },
    ])
    const both = setupHistory(undefined, false, false, { evolution: brou })
    await both.setup
    expect(recentCalls(both.fetchCalls)).toEqual([
      { origin: 'brou', code: 'USD', type: '', limit: 8 },
      { origin: 'brou', code: 'USD', type: 'EBROU', limit: 8 },
    ])
    const unknown = setupHistory()
    await unknown.setup
    expect(recentCalls(unknown.fetchCalls)).toEqual([
      { origin: 'brou', code: 'USD', type: undefined, limit: 8 },
    ])
  })

  it('un precio que se movió mucho no le quita los cambios al otro', async () => {
    // Los diez más nuevos son del eBROU: pedidos juntos, la pizarra se quedaba sin ninguno.
    const ebrou = Array.from({ length: 10 }, (_, i) =>
      change(`2026-09-22T${String(20 - i).padStart(2, '0')}:00:00.000Z`, { type: 'EBROU' })
    )
    const board = Array.from({ length: 10 }, (_, i) =>
      change(`2026-09-${String(20 - i).padStart(2, '0')}T15:00:00.000Z`)
    )
    const { setup } = setupHistory(undefined, false, false, {
      evolution: brou,
      changes: [...ebrou, ...board],
    })
    const page = (await setup) as any
    const shown = page.recentChangeRows.value.filter(page.isShownChange)
    expect(shown).toHaveLength(8)
    expect(shown.every((row: { type: string }) => row.type === '')).toBe(true)
    page.pickedType.value = 'EBROU'
    await vue.nextTick()
    expect(page.recentChangeRows.value.filter(page.isShownChange)).toHaveLength(8)
  })

  it('formatea cada fila en el idioma de la página, con fecha de Montevideo, y corta en 8', async () => {
    const changes = Array.from({ length: 10 }, (_, i) =>
      change(`2026-09-${String(22 - i).padStart(2, '0')}T15:00:00.000Z`, {
        buyChanged: i % 2 === 0,
        type: i === 1 ? 'EBROU' : '',
      })
    )
    const { setup } = setupHistory(undefined, false, false, { changes })
    const page = (await setup) as any
    expect(page.recentChangeRows.value).toHaveLength(8)
    expect(page.recentChangeRows.value[0]).toMatchObject({
      day: '22/09/2026',
      type: '',
      buyChanged: true,
      sellChanged: true,
      previousBuy: '39,10',
      buy: '39,35',
      previousSell: '40,50',
      sell: '40,75',
    })
    expect(page.recentChangeRows.value[1]).toMatchObject({ day: '21/09/2026', type: 'EBROU' })
  })

  it('sin datos no hay filas, y la página del BCU ni siquiera consulta', async () => {
    const empty = setupHistory(undefined, false, false, { changes: [] })
    expect(((await empty.setup) as any).recentChangeRows.value).toEqual([])
    const bcu = setupHistory(undefined, false, false, {
      origin: 'bcu',
      changes: [change('2026-09-22T15:00:00.000Z')],
    })
    const page = (await bcu.setup) as any
    expect(recentCalls(bcu.fetchCalls)).toEqual([])
    expect(page.recentChangeRows.value).toEqual([])
  })
})

// El botón «Todas las cotizaciones de <casa> hoy» es el enlace con la marca como ancla hacia la
// página de marca (utils/casaBrandPage.ts). Una casa con el scraper caído no está en el tablero del
// día y su página de marca responde 404, así que con una cotización vieja el botón cae en la ficha.
describe('el botón con el nombre de la casa va a su página de marca', () => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Montevideo' })

  it('con la cotización de hoy, a /historico/<casa>', async () => {
    const { setup } = setupHistory(undefined, false, false, {
      evolution: [bcuRow(today, '', 39, 41)],
    })
    expect(((await setup) as any).brandHubPath.value).toBe('/historico/brou')
  })

  it('con una cotización vieja, a la ficha, que existe para toda casa', async () => {
    const { setup } = setupHistory(undefined, false, false, {
      evolution: [bcuRow('2026-01-05', '', 39, 41)],
    })
    expect(((await setup) as any).brandHubPath.value).toBe('/casa/brou')
  })

  it('el BCU va a su propia página aunque su último dato sea de otro día', async () => {
    const { setup } = setupHistory(undefined, false, false, {
      origin: 'bcu',
      evolution: [bcuRow('2026-01-05')],
    })
    expect(((await setup) as any).brandHubPath.value).toBe('/historico/bcu')
  })
})
