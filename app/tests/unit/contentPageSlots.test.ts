import * as vue from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import type { ContentPageMeta } from '../../utils/contentPage'
import * as faqEntries from '../../utils/faqEntries'
import * as ogCardText from '../../utils/ogCardText'
import * as pageSeo from '../../utils/pageSeo'
import { compileComponent, evaluateComponent } from './helpers/sfc'

// The slots that let a page put its own components in the kit, rendered: what a slot replaces goes
// away, and what the frame promises (the head tags, the FAQ's JSON-LD) is still written.

const PAGE: ContentPageMeta = {
  path: '/una-pagina-uruguay',
  title: 'Una página',
  description: 'Una descripción.',
  h1: 'El título',
  eyebrow: 'TRÁMITES',
  icon: 'mdi-file',
  lead: 'La respuesta.',
  verifiedAt: '2026-12-22',
  sources: [{ label: 'Una ley', url: 'https://www.impo.com.uy/ley' }],
  faqs: [{ id: 'una', question: '¿Una?', answer: 'La única.' }],
  related: [{ to: '/otra', label: 'Otra', note: 'De qué trata.' }],
}

const written = { seo: 0, faqSchema: 0 }
const globals = {
  useLocalePath: () => (path: string) => path,
  useI18n: () => ({ locale: vue.ref('es') }),
  useFaqSchema: () => written.faqSchema++,
  usePageSeo: () => {
    written.seo++
    return { canonicalUrl: vue.ref('https://cambio-uruguay.com/una-pagina-uruguay') }
  },
}
const modules = {
  '~/utils/ogCardText': ogCardText,
  '~/utils/pageSeo': pageSeo,
  '~/utils/format': { formatIsoDay: (day: string) => day },
  '~/utils/faqEntries': faqEntries,
}

const KIT = {
  ContentPage: 'components/ContentPage.vue',
  PageHead: 'components/PageHead.vue',
  PageSection: 'components/PageSection.vue',
  PageSources: 'components/PageSources.vue',
  PageNextSteps: 'components/PageNextSteps.vue',
  FaqSection: 'components/Faq/FaqSection.vue',
  FaqPanels: 'components/Faq/FaqPanels.vue',
  StatRow: 'components/StatRow.vue',
  StatTile: 'components/StatTile.vue',
  NormCard: 'components/NormCard.vue',
}
const kit = Object.fromEntries(
  Object.entries(KIT).map(([name, path]) => [
    name,
    evaluateComponent(compileComponent(path, name), globals, modules),
  ])
)

/** Whatever Vuetify and the site register and is not under test: its slots, in order. */
const passThrough: vue.Component = {
  inheritAttrs: false,
  setup:
    (_props, { slots }) =>
    () =>
      Object.values(slots).map(slot => slot?.({})),
}
const PASS = [
  'VContainer',
  'VChip',
  'VIcon',
  'VBreadcrumbs',
  'VExpansionPanels',
  'VExpansionPanel',
  'VExpansionPanelTitle',
  'VExpansionPanelText',
  'NuxtLink',
  'AdSlot',
  'RowList',
  'RowItem',
  'SurfaceCard',
]

type Slots = Record<string, (props: any) => unknown>

function render(name: keyof typeof KIT, props: Record<string, unknown>, slots: Slots = {}) {
  written.seo = 0
  written.faqSchema = 0
  const app = vue.createSSRApp({ render: () => vue.h(kit[name]!, props, slots) })
  for (const [tag, component] of Object.entries(kit)) app.component(tag, component)
  for (const tag of PASS) app.component(tag, passThrough)
  return renderToString(app)
}

describe('ContentPage: la página pone lo suyo', () => {
  it('sin slots dibuja el marco entero', async () => {
    const html = await render('ContentPage', { page: PAGE })
    for (const text of ['El título', 'La respuesta.', 'La única.', 'Una ley', 'De qué trata.'])
      expect(html).toContain(text)
    expect(written).toEqual({ seo: 1, faqSchema: 1 })
  })

  it('#head reemplaza el encabezado y el SEO se escribe igual', async () => {
    const html = await render(
      'ContentPage',
      { page: PAGE },
      { head: () => vue.h('h1', 'Mi portada') }
    )
    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(html).toContain('Mi portada')
    expect(html).not.toContain('La respuesta.')
    expect(written).toEqual({ seo: 1, faqSchema: 1 })
  })

  it('#faq dibuja las preguntas a su modo, con su título y su JSON-LD', async () => {
    const html = await render(
      'ContentPage',
      { page: PAGE },
      { faq: ({ items }) => vue.h('output', items[0].answer) }
    )
    expect(html).toContain('<output>La única.</output>')
    expect(html.match(/La única\./g)).toHaveLength(1)
    expect(html).toContain('Preguntas frecuentes')
    expect(written.faqSchema).toBe(1)
  })

  it('#foot deja el pie entero en manos de la página', async () => {
    const html = await render(
      'ContentPage',
      { page: PAGE },
      { default: () => vue.h('p', 'El cuerpo'), foot: () => vue.h('footer', 'Mi pie') }
    )
    expect(html).toContain('El cuerpo')
    expect(html).toContain('<footer>Mi pie</footer>')
    expect(html).not.toContain('Una ley')
  })
})

describe('las piezas: lo de adentro se puede cambiar', () => {
  const own = () => vue.h('output', 'Lo mío')

  it('PageSection free no toca lo que lleva adentro', async () => {
    const html = await render('PageSection', { title: 'Calcular', free: true }, { default: own })
    expect(html).toContain('Calcular')
    expect(html).toMatch(/class="page-free"[^>]*>(?:<!--.*?-->)*<output>/)
    expect(html).not.toContain('page-section__body')
  })

  it('FaqPanels #answer recibe la pregunta', async () => {
    const html = await render(
      'FaqPanels',
      { items: PAGE.faqs },
      { answer: ({ item }) => vue.h('output', item.id) }
    )
    expect(html).toContain('<output>una</output>')
    expect(html).not.toContain('La única.')
  })

  it('StatRow recibe la cifra', async () => {
    const stats = [{ label: 'Común', value: '$ 502' }]
    const html = await render(
      'StatRow',
      { stats },
      { default: ({ stat }) => vue.h('output', stat.value) }
    )
    expect(html).toContain('<output>$ 502</output>')
    expect(html).not.toContain('stat-tile')
  })

  it('NormCard cambia la explicación y conserva la cita', async () => {
    const props = { headline: 'Regla', detail: 'Texto', quote: 'La letra', article: 'Ley 1' }
    const html = await render('NormCard', props, { default: own })
    expect(html).toContain('Lo mío')
    expect(html).toContain('«La letra»')
    expect(html).not.toContain('Texto')
  })
})
