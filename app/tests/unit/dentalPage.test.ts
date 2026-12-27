// /precios-dentista-uruguay dibujada entera, con las piezas del kit de verdad y la tabla de datos reducida
// a sus celdas: qué dice en diciembre y qué dice en enero, cuando la lista de la Facultad ya venció.
import * as vue from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import * as bankosTerms from '../../utils/bankosTerms'
import * as dentalPrices from '../../utils/dentalPrices'
import * as format from '../../utils/format'
import { compileComponent, evaluateComponent } from './helpers/sfc'

const modules = {
  '~/utils/bankosTerms': bankosTerms,
  '~/utils/dentalPrices': dentalPrices,
  '~/utils/format': format,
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

async function render(today: string): Promise<string> {
  const page = load('pages/precios-dentista-uruguay.vue', {
    useLocalePath: () => (path: string) => path,
    useI18n: () => ({ locale: vue.ref('es') }),
    useState: () => vue.ref(today),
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
    expect(text(html)).toContain('la pone en $ 1.235 y las clínicas')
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
})
