// /precios-dentista-uruguay dibujada entera, con las piezas del kit de verdad y la tabla de datos reducida
// a sus celdas: qué dice en diciembre y qué dice en enero, cuando la lista de la Facultad ya venció.
import * as vue from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import * as bankosTerms from '../../utils/bankosTerms'
import * as dentalPrices from '../../utils/dentalPrices'
import * as format from '../../utils/format'
import * as ogCardText from '../../utils/ogCardText'
import { compileComponent, evaluateComponent } from './helpers/sfc'

const modules = {
  '~/utils/bankosTerms': bankosTerms,
  '~/utils/dentalPrices': dentalPrices,
  '~/utils/format': format,
  '~/utils/ogCardText': ogCardText,
}
const load = (path: string, globals = {}) =>
  evaluateComponent(compileComponent(path, path), globals, modules)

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
/** Cada fila con cada slot de celda, que es lo que la página le da a la tabla. */
const Table = vue.defineComponent({
  props: ['headers', 'items'],
  setup:
    (props, { slots }) =>
    () =>
      vue.h(
        'table',
        props.items.map((item: Record<string, unknown>) =>
          vue.h(
            'tr',
            props.headers.map(({ key }: { key: string }) =>
              vue.h('td', slots[`item.${key}`]?.({ item }) ?? String(item[key] ?? ''))
            )
          )
        )
      ),
})
const Link = {
  props: ['to'],
  setup:
    (props: { to: string }, { slots }: { slots: vue.Slots }) =>
    () =>
      vue.h('a', { href: props.to }, slots.default?.()),
}

const NOTHING = dentalPrices.dentalNothingLive()
/** `published`: lo que contesta la API; null, que no contestó. */
async function render(
  today: string,
  published: dentalPrices.DentalPublished | null = NOTHING
): Promise<string> {
  const page = load('pages/precios-dentista-uruguay.vue', {
    useLocalePath: () => (path: string) => path,
    useI18n: () => ({ locale: vue.ref('es') }),
    useState: () => vue.ref(today),
    useFetch: async (_url: string, options: { default: () => unknown }) => ({
      data: vue.ref(published ?? options.default()),
    }),
  })
  const app = vue.createSSRApp(page)
  for (const name of [
    'PageSection',
    'StatRow',
    'StatTile',
    'SurfaceCard',
    'BulletList',
    'EngravedHead',
  ])
    app.component(name, load(`components/${name}.vue`))
  for (const name of ['DataTableTools', 'FactTable']) app.component(name, Table)
  for (const name of ['ContentPage', 'VAlert', 'VCard', 'VSheet'])
    app.component(name, slotsOf('div'))
  for (const name of ['VIcon', 'RichText', 'DentistBudgetCheck', 'DentistPaidReport'])
    app.component(name, slotsOf('i'))
  app.component('NuxtLink', Link)
  const warnings: string[] = []
  app.config.warnHandler = message => warnings.push(message)
  const html = await renderToString(app)
  expect(warnings).toEqual([])
  return html
}
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('\u00A0', ' ')
    .replace(/\s+/g, ' ')

describe('/precios-dentista-uruguay', () => {
  it('contesta primero, y enlaza al directorio arriba y después de las tablas', async () => {
    const html = await render('2026-12-27')
    expect(text(html)).toContain('La primera consulta es gratis en la Facultad de Odontología.')
    expect(text(html)).toContain(
      'la pone en $ 1.235. Las clínicas que publican su precio cobran hasta $ 1.200.'
    )
    expect(html.split('href="/negocios-uruguay/dentistas"')).toHaveLength(3)
    expect(html.match(/href="\/mutualista\/[a-z-]+"/g)).toHaveLength(34)
    expect(html).not.toMatch(/undefined|NaN|\[object/)
  })

  it('en diciembre la lista de la Facultad está vigente; en enero avisa que venció', async () => {
    expect(text(await render('2026-12-31'))).not.toContain('ya venció')
    expect(text(await render('2027-01-01'))).toContain(
      'La lista de la Facultad era de 2026 y ya venció.'
    )
  })

  it('una promoción sale con su fecha y desaparece cuando termina', async () => {
    expect(text(await render('2027-01-31'))).toContain('31 de enero de 2027')
    expect(text(await render('2027-02-01'))).not.toContain('Espacio Dental')
  })

  it('sin la API muestra lo cargado a mano, con el día en que se vio', async () => {
    const html = text(await render('2026-12-27', null))
    expect(html).toContain('CADO Salto')
    expect(html).toContain('27 de diciembre de 2026')
    expect(html).toBe(text(await render('2026-12-27')))
  })

  it('suma lo que leyó el directorio, con su fecha, su ficha y la página de la clínica', async () => {
    const live = {
      service: 'alineadores',
      treatment: 'alineadores',
      label: 'Alineadores',
      amount: 60_000,
      currency: 'UYU',
      kind: 'desde',
      url: 'https://otra.uy/precios',
      readAt: '2027-01-10',
      name: 'Otra Clínica',
      address: 'Rivera 1',
      city: 'Rivera',
      ficha: '/negocios-uruguay/dentistas/local/otra',
    } as const
    const html = await render('2027-01-20', { live: [live], checks: [] })
    expect(html).toContain('href="/negocios-uruguay/dentistas/local/otra"')
    expect(html).toContain('href="https://otra.uy/precios"')
    expect(text(html)).toContain('10 de enero de 2027')
    // Entra también en la tabla de tratamientos.
    expect(text(html)).toContain('$ 55.200 a $ 89.0003 clínicas')
  })

  it('cuando todos los precios de clínicas vencieron lo dice, sin romperse', async () => {
    const html = text(await render('2028-01-01', null))
    expect(html).not.toContain('CADO Salto')
    expect(html).toContain('Ninguna lo publica')
    expect(html).not.toContain('cobran hasta')
  })
})
