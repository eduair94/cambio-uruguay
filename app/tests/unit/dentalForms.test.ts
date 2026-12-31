// @vitest-environment jsdom
// «¿Es caro mi presupuesto?» y «Contá cuánto pagaste» (components/dentist/), montados con Vuetify de
// verdad: lo que el lector lee al escribir un monto y lo que sale del navegador, que es sólo lo que envía.
import { createRequire } from 'node:module'
import * as vue from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createChallenge, powKey } from '../../server/utils/proofOfWork'
import * as decimalInput from '../../utils/decimalInput'
import * as dentalPrices from '../../utils/dentalPrices'
import * as emprendimientos from '../../utils/emprendimientos'
import * as ogCardText from '../../utils/ogCardText'
import * as pow from '../../utils/proofOfWork'
import { compileComponent, evaluateComponent } from './helpers/sfc'

const require = createRequire(import.meta.url)
const { createVuetify, components } = require('vuetify/dist/vuetify.js')
const { VSelect: _menu, ...vuetifyComponents } = components

/** El menú de Vuetify no se abre en jsdom: un <select> con el mismo contrato. */
const NativeSelect = vue.defineComponent({
  props: ['modelValue', 'items', 'label', 'errorMessages'],
  emits: ['update:modelValue'],
  setup: (props, { emit }) => {
    return () =>
      vue.h('label', [
        props.label,
        vue.h(
          'select',
          {
            value: props.modelValue,
            onChange: (event: Event) =>
              emit('update:modelValue', (event.target as HTMLSelectElement).value),
          },
          props.items.map((item: { value: string; title: string }) =>
            vue.h('option', { value: item.value }, item.title)
          )
        ),
        props.errorMessages,
      ])
  },
})

const track = vi.fn()
const fetchMock = vi.fn()
const globals = {
  useTrack: () => track,
  $fetch: fetchMock,
  AbortController,
  setTimeout,
  Intl,
  Date,
  Math,
}
const modules = {
  '~/utils/dentalPrices': dentalPrices,
  '~/utils/decimalInput': decimalInput,
  '~/utils/emprendimientos': emprendimientos,
  '~/utils/ogCardText': ogCardText,
  '~/utils/proofOfWork': pow,
}
const load = (path: string) => evaluateComponent(compileComponent(path, path), globals, modules)
const SITE = {
  DecimalField: load('components/DecimalField.vue'),
  SurfaceCard: load('components/SurfaceCard.vue'),
  BulletList: load('components/BulletList.vue'),
  FactTable: load('components/FactTable.vue'),
  RichText: { props: ['text'], setup: (props: any) => () => props.text },
  DentistPriceRows: load('components/dentist/PriceRows.vue'),
}
const BudgetCheck = load('components/dentist/BudgetCheck.vue')
const { regular: published } = dentalPrices.dentalClinicRows('2026-12-27')
const PaidReport = load('components/dentist/PaidReport.vue')

const noop = () => {}
const g = globalThis as Record<string, any>
g.ResizeObserver ??= class {
  observe = noop
  unobserve = noop
  disconnect = noop
}
g.IntersectionObserver ??= class {
  observe = noop
  unobserve = noop
  disconnect = noop
}
g.visualViewport ??= new EventTarget()
window.matchMedia ??= (() => ({
  matches: false,
  addEventListener: noop,
  removeEventListener: noop,
})) as any
Element.prototype.scrollIntoView = noop

function mount(component: vue.Component, props: Record<string, unknown> = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = vue.createApp({
    render: () => vue.h(components.VApp, null, () => vue.h(component, props)),
  })
  app.use(createVuetify({ components: vuetifyComponents }))
  app.component('VSelect', NativeSelect)
  for (const [name, piece] of Object.entries(SITE)) app.component(name, piece)
  app.mount(host)
  return host
}
const flush = async (ms = 0) => {
  await new Promise(resolve => setTimeout(resolve, ms))
  await vue.nextTick()
}
const text = (host: Element | null) =>
  (host?.textContent ?? '').replaceAll('\u00A0', ' ').replace(/\s+/g, ' ')
async function pick(host: HTMLElement, label: string, value: string, nth = 0) {
  const select = [...host.querySelectorAll('label')]
    .filter(node => node.textContent!.startsWith(label))
    [nth]!.querySelector('select')!
  select.value = value
  select.dispatchEvent(new Event('change'))
  await flush()
}
async function amount(host: HTMLElement, value: string, nth = 0) {
  const input = host.querySelectorAll<HTMLInputElement>('.price-rows__amount input')[nth]!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}
const find = <T extends HTMLElement>(host: HTMLElement, id: string) =>
  host.querySelector<T>(`[data-testid="${id}"]`)!

afterEach(() => {
  document.body.innerHTML = ''
  fetchMock.mockReset()
  track.mockReset()
})

describe('¿es caro mi presupuesto?', () => {
  it('dice a cuánto está de cada precio, y «1.000» es mil', async () => {
    const host = mount(BudgetCheck, { published })
    expect(find(host, 'dental-budget-result')).toBeNull()
    await pick(host, 'Tratamiento', 'limpieza')
    await amount(host, '3.424')
    const result = text(find(host, 'dental-budget-result'))
    expect(result).toContain('Limpieza: $ 3.424')
    expect(result).toContain('Está 20 % por encima de la referencia de la AOU: $ 2.853.')
    expect(result).toContain(
      'Está 37 % por encima del precio más alto que publican las clínicas: $ 2.500.'
    )
    expect(result).toContain('la Facultad de Odontología cobra $ 470.')
    expect(result).toContain('Tu presupuesto en pesos suma $ 3.424.')
    // Nada sale del navegador.
    expect(fetchMock).not.toHaveBeenCalled()
    expect(track).not.toHaveBeenCalled()
  })

  it('dentro del rango muestra los dos extremos; sin precio, lo dice', async () => {
    // Los alineadores no tienen valor de la AOU ni de la Facultad: sin clínicas, no queda ninguno.
    const others = published.filter(({ key }) => key !== 'alineadores')
    const host = mount(BudgetCheck, { published: others })
    await pick(host, 'Tratamiento', 'limpieza')
    await amount(host, '2.000')
    find(host, 'dental-row-add').click()
    await flush()
    await pick(host, 'Tratamiento', 'alineadores', 1)
    await amount(host, '80.000', 1)
    const result = text(find(host, 'dental-budget-result'))
    expect(result).toContain('Está dentro de lo que publican las clínicas: $ 1.200 a $ 2.500.')
    expect(result).toContain('No tenemos un precio publicado para comparar.')
    expect(result).toContain('Filas que quedaron afuera de esa cuenta: 1.')
  })

  it('un precio en dólares se compara y se escribe en dólares', async () => {
    const host = mount(BudgetCheck, { published })
    await pick(host, 'Tratamiento', 'implante')
    await amount(host, '738')
    const result = text(find(host, 'dental-budget-result'))
    expect(result).toContain(
      'Está 20 % por encima del precio más alto que publican las clínicas: US$ 615.'
    )
    expect(result).toContain('Tu presupuesto en dólares suma US$ 738.')
  })

  it('pasa las filas al formulario sólo si el lector lo pide', async () => {
    const onReport = vi.fn()
    const host = mount(BudgetCheck, { published, onReport })
    await pick(host, 'Tratamiento', 'implante')
    await amount(host, '700')
    expect(onReport).not.toHaveBeenCalled()
    find(host, 'dental-budget-report').click()
    // El implante se publica en dólares: la moneda se eligió sola.
    expect(onReport).toHaveBeenCalledWith([{ treatment: 'implante', amount: 700, currency: 'USD' }])
  })
})

describe('contá cuánto pagaste', () => {
  const TODAY = '2026-12-27'
  const api = (post: () => unknown = () => ({ ok: true })) =>
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/dentista/precios') return { items: [] }
      if (url === '/api/pow/challenge') return createChallenge(powKey('k')!, Date.now(), 200)
      return post()
    })
  const posts = () =>
    fetchMock.mock.calls.filter(([url]) => url === '/api/dentista/precios/reportar')
  const submit = (host: HTMLElement) =>
    find(host, 'dental-paid-form').dispatchEvent(new Event('submit', { cancelable: true }))

  it('sin datos no manda nada y marca qué falta', async () => {
    api()
    const host = mount(PaidReport, { today: TODAY })
    await flush()
    expect(text(host)).toContain('Todavía no llegamos en ningún tratamiento.')
    find(host, 'dental-paid-open').click()
    await flush()
    expect(text(host)).not.toContain('Elegí el tratamiento')
    submit(host)
    await flush(10)
    for (const message of [
      'Elegí el tratamiento',
      'Escribí el monto',
      'Elegí dónde',
      'Elegí el departamento',
      'Elegí el mes',
    ])
      expect(text(host)).toContain(message)
    expect(posts()).toHaveLength(0)
  })

  it('las filas del presupuesto llegan escritas y se mandan recién al enviar', async () => {
    api()
    const seed = vue.ref<dentalPrices.DentalQuoteRow[] | null>(null)
    const Wrapper = { setup: () => () => vue.h(PaidReport, { today: TODAY, seed: seed.value }) }
    const host = mount(Wrapper)
    await flush()
    expect(find(host, 'dental-paid-form')).toBeNull()
    seed.value = [{ treatment: 'limpieza', amount: 2_000, currency: 'UYU' }]
    await flush(10)
    expect(posts()).toHaveLength(0)
    await pick(host, 'Dónde te atendiste', 'particular')
    await pick(host, 'Departamento', 'salto')
    await pick(host, 'Cuándo pagaste', '2026-11')
    submit(host)
    await flush(pow.POW_MIN_AGE_MS + 800)
    expect(posts()).toHaveLength(1)
    expect(posts()[0]![1].body).toMatchObject({
      rows: [{ treatment: 'limpieza', amount: 2_000, currency: 'UYU' }],
      place: 'particular',
      department: 'salto',
      month: '2026-11',
      website: '',
      pow: { number: expect.any(Number) },
    })
    expect(find(host, 'dental-paid-sent')).not.toBeNull()
    // A la analítica va que se usó, nunca el tratamiento.
    expect(track).toHaveBeenCalledWith('dental_price_report', { rows: 1 })
  }, 15_000)

  it('si falla lo dice y no pierde lo escrito', async () => {
    api(() => {
      throw Object.assign(new Error('x'), { statusCode: 503 })
    })
    const seed = vue.ref<dentalPrices.DentalQuoteRow[] | null>(null)
    const host = mount({
      setup: () => () => vue.h(PaidReport, { today: TODAY, seed: seed.value }),
    })
    seed.value = [{ treatment: 'limpieza', amount: 2_000, currency: 'UYU' }]
    await flush(10)
    await pick(host, 'Dónde te atendiste', 'particular')
    await pick(host, 'Departamento', 'salto')
    await pick(host, 'Cuándo pagaste', '2026-11')
    submit(host)
    await flush(pow.POW_MIN_AGE_MS + 800)
    expect(text(find(host, 'dental-paid-error'))).toContain('No se pudo enviar')
    expect(host.querySelector<HTMLInputElement>('.price-rows__amount input')!.value).toBe('2000')
  }, 15_000)
})
