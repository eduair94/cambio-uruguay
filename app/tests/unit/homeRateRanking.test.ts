// Una fila del ranking de la portada, renderizada de verdad: qué dice, a dónde enlaza y qué marca.
import * as vue from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { requiresAccount } from '../../utils/exchangeChannel'
import { compareRateAmounts } from '../../utils/rateAmountComparison'
import { compileComponent, evaluateComponent, registerStubs } from './helpers/sfc'

const source = compileComponent('components/home/RateRanking.vue', 'rate-ranking')
  // Injected below as globals.
  .replace(/^import \{ (requiresAccount|compareRateAmounts) \} from '[^']+'\s*$/gm, '')

async function render(props: Record<string, unknown>) {
  const Ranking = evaluateComponent(source, {
    requiresAccount,
    compareRateAmounts,
    useLocalePath: () => (path: string) => path,
    dateLocale: () => 'es-UY',
    useI18n: ({ messages }: { messages: { es: Record<string, string> } }) => ({
      locale: vue.ref('es'),
      t: (key: string, params: Record<string, string> = {}) =>
        messages.es[key]!.replace(/\{(\w+)\}/g, (_, name: string) => params[name]!),
    }),
  })
  const app = vue.createSSRApp(Ranking, props)
  registerStubs(app)
  app.config.globalProperties.canonicalRoutePath = (path: string) => path.toLowerCase()
  app.component('StaleRateChip', {
    props: ['entry'],
    setup: (p: { entry: { days: number } | null }) => () =>
      p.entry ? vue.h('b', { class: 'stale' }, `${p.entry.days} d`) : null,
  })
  const html = await renderToString(app)
  return html.replace(/<!--.*?-->/g, '')
}

const rates = [
  { origin: 'prex', source: 'Prex', rate: 40.54, type: '', frozen: null },
  { origin: 'cambial', source: 'Cambial', rate: 40.5, type: '', frozen: null },
  { origin: 'brou', source: 'BROU', rate: 40.355, type: 'EBROU', frozen: { days: 9 } },
]
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

describe('the ranking of the home', () => {
  it('each row links the history of its casa, in the order it was given', async () => {
    const html = await render({ title: 'T', rates, code: 'USD', amount: 100, selling: true })
    expect([...html.matchAll(/href="([^"]+)"/g)].map(m => m[1])).toEqual([
      '/historico/prex/usd',
      '/historico/cambial/usd',
      '/historico/brou/usd',
    ])
  })

  it('says what each one gives for the amount, the difference, and who asks for an account', async () => {
    const html = await render({ title: 'T', rates, code: 'USD', amount: 100, selling: true })
    const rows = html.split('<li').slice(1).map(text)
    expect(rows[0]).toContain('Requiere cuenta')
    expect(rows[0]).toContain('$ 4.054,00')
    expect(rows[0]).toContain('a 40,54')
    expect(rows[1]).toContain('$ 4 menos que la primera')
    expect(rows[1]).not.toContain('Requiere cuenta')
    expect(rows[2]).toMatch(/Requiere cuenta · \$ 18,50 menos/)
    expect(rows[0]).toContain('Recibís (UYU)')
  })

  it('a board that has not moved keeps its badge, outside the link', async () => {
    const html = await render({ title: 'T', rates, code: 'USD', amount: 100, selling: true })
    expect(html.match(/class="stale[^"]*"/g)).toHaveLength(1)
    expect(html).toMatch(/<\/a><b class="stale[^"]*"/)
  })

  it('with no amount to compare (a pair without pesos) the row is the price alone', async () => {
    const html = await render({ title: 'T', rates, code: 'USD', amount: 0, selling: false })
    expect(text(html)).toContain('$ 40,54')
    expect(html).not.toContain('rate-amount__total')
    expect(text(html)).not.toMatch(/Pagás|más que/)
  })
})
