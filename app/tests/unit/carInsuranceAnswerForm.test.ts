// @vitest-environment jsdom
// El formulario «¿Cuánto pagás de seguro?» de la ficha (components/cars/InsuranceAnswer.vue), con Vuetify
// reemplazado por dobles: qué pide (los campos de la solicitud del BSE, nunca datos de la persona), con
// qué arranca (el departamento del aviso), qué manda (con la prueba de trabajo de la alerta sin cuenta) y
// qué muestra del resumen.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createChallenge, powKey } from '../../server/utils/proofOfWork'
import * as carOwnership from '../../utils/carOwnership'
import * as cars from '../../utils/cars'
import * as pow from '../../utils/proofOfWork'

type Attrs = Record<string, unknown>
const FILE = join(__dirname, '..', '..', 'components', 'cars', 'InsuranceAnswer.vue')
const SOURCE = readFileSync(FILE, 'utf8')
const key = powKey('k')!

/** Lo último que recibió cada control, por su etiqueta, para mirarlo y para elegir un valor. */
const received: Record<string, Attrs> = {}
const double = (name: string, render?: (slots: vue.Slots, attrs: Attrs) => unknown) =>
  vue.defineComponent({
    name,
    inheritAttrs: false,
    setup:
      (_, { attrs, slots }) =>
      () => {
        received[String(attrs.label ?? attrs['data-testid'] ?? name)] = { ...attrs }
        return (render ? render(slots, attrs) : slots.default?.()) as vue.VNodeChild
      },
  })

const route = { hash: '' }
const track = vi.fn()
let fetchImpl: (url: string, options?: Attrs) => Promise<unknown>
const fetch = vi.fn((url: string, options?: Attrs) => fetchImpl(url, options))

function load(): vue.Component {
  const { descriptor } = parse(SOURCE, { filename: FILE })
  const { content } = compileScript(descriptor, { id: 'insurance-answer', inlineTemplate: true })
  const { outputText } = ts.transpileModule(content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const modules: Record<string, unknown> = {
    vue,
    '~/utils/anonymousClientId': { anonymousClientId: () => 'cliente-de-prueba' },
    '~/utils/carOwnership': carOwnership,
    '~/utils/cars': cars,
    '~/utils/proofOfWork': pow,
  }
  const exports = {} as { default: vue.Component }
  const globals = {
    ref: vue.ref,
    reactive: vue.reactive,
    computed: vue.computed,
    onMounted: vue.onMounted,
    onBeforeUnmount: vue.onBeforeUnmount,
    useTrack: () => track,
    useRoute: () => route,
    $fetch: fetch,
  }
  new Function('exports', 'require', ...Object.keys(globals), outputText)(
    exports,
    (name: string) => {
      if (!(name in modules)) throw new Error(`Unexpected import: ${name}`)
      return modules[name]
    },
    ...Object.values(globals)
  )
  return exports.default
}

const component = load()
let app: vue.App | null = null
const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms))

async function mount(department: string | null = 'Canelones'): Promise<HTMLElement> {
  app = vue.createApp({
    render: () =>
      vue.h(component, {
        car: { marketSlug: 'nissan-kicks', model: 'Kicks', year: 2022, department },
      }),
  })
  app.component(
    'VBtn',
    double('VBtn', (slots, attrs) =>
      vue.h('button', { type: attrs.type ?? 'button', onClick: attrs.onClick }, slots.default?.())
    )
  )
  app.component(
    'VAlert',
    double('VAlert', (slots, attrs) => vue.h('div', attrs, slots.default?.()))
  )
  app.component(
    'VSelect',
    double('VSelect', () => null)
  )
  app.component(
    'VTextField',
    double('VTextField', () => null)
  )
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  await settle()
  return host
}
const choose = async (label: string, value: unknown) => {
  ;(received[label]!['onUpdate:modelValue'] as (value: unknown) => void)(value)
  await vue.nextTick()
}
const submit = async (host: HTMLElement) => {
  host.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await settle()
}
const posts = () => fetch.mock.calls.filter(call => call[1]?.method === 'POST')

beforeEach(() => {
  route.hash = ''
  track.mockReset()
  fetch.mockClear()
  for (const name of Object.keys(received)) Reflect.deleteProperty(received, name)
  fetchImpl = async url => {
    if (url === '/api/cars/seguro') return { items: [] }
    throw new Error(url)
  }
})
afterEach(() => {
  app?.unmount()
  app = null
  document.body.innerHTML = ''
})

describe('«¿Cuánto pagás de seguro?»', () => {
  it('pide los campos de la solicitud del BSE y nunca datos de la persona', async () => {
    route.hash = '#cuanto-pagas-de-seguro'
    await mount()
    expect(Object.keys(received).filter(name => received[name]!.label)).toEqual([
      'Cobertura',
      'Deducible',
      'Compañía',
      'Departamento',
      'Cómo lo pagás',
      'Cuánto pagás por año, en pesos',
    ])
    expect((received.Deducible!.items as Array<{ title: string }>).map(item => item.title)).toEqual(
      ['Sin deducible', 'Medio', '1', '2', '3', 'No sé']
    )
    const template = SOURCE.slice(SOURCE.indexOf('<template>'), SOURCE.lastIndexOf('</template>'))
    expect(template).not.toMatch(/c[ée]dula|nacimiento|nombre|correo|e-?mail|tel[ée]fono|celular/i)
  })

  it('llega abierto desde el panel del costo y arranca con el departamento del aviso', async () => {
    route.hash = '#cuanto-pagas-de-seguro'
    const host = await mount('Canelones')
    expect(host.querySelector('section')!.id).toBe(carOwnership.CAR_INSURANCE_ANSWER_ANCHOR)
    expect(host.querySelector('form')).not.toBeNull()
    expect(received.Departamento!.modelValue).toBe('Canelones')
    expect(received.Departamento!.clearable).toBeUndefined()
  })

  it('sin el ancla queda cerrado hasta tocar el botón', async () => {
    const host = await mount()
    expect(host.querySelector('form')).toBeNull()
    host.querySelector<HTMLButtonElement>('button')!.click()
    await settle()
    expect(host.querySelector('form')).not.toBeNull()
  })

  it('no manda nada sin deducible ni departamento, y dice qué falta', async () => {
    route.hash = '#cuanto-pagas-de-seguro'
    const host = await mount(null)
    await submit(host)
    // Todo lo que falta, de una vez.
    expect(received.Deducible!['error-messages']).toBe(
      'Elegí el deducible. Si no lo sabés, «No sé».'
    )
    expect(received.Departamento!['error-messages']).toBe('Elegí el departamento.')
    // Y cada campo deja de marcarse apenas se corrige, sin volver a enviar.
    await choose('Deducible', 'no-se')
    expect(received.Deducible!['error-messages']).toBeUndefined()
    await choose('Compañía', 'BSE')
    await submit(host)
    expect(received.Departamento!['error-messages']).toBe('Elegí el departamento.')
    expect(posts()).toHaveLength(0)
  })

  it('en cuotas pide el total del año y manda la respuesta con la prueba de trabajo', async () => {
    fetchImpl = async url => {
      if (url === '/api/cars/seguro') return { items: [] }
      if (url === '/api/pow/challenge') return createChallenge(key, Date.now(), 300)
      throw new Error(url)
    }
    route.hash = '#cuanto-pagas-de-seguro'
    const host = await mount()
    await choose('Deducible', 'medio')
    await choose('Compañía', 'BSE')
    await choose('Cómo lo pagás', 'cuotas')
    expect(received['Total del año, sumando las cuotas']).toBeDefined()
    await choose('Total del año, sumando las cuotas', '42.000')
    host.querySelector('form')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    await submit(host)
    await settle(pow.POW_MIN_AGE_MS + 600)
    const [call] = posts()
    expect(call![0]).toBe('/api/cars/seguro')
    const body = call![1]!.body as Attrs
    expect(body).toMatchObject({
      marketSlug: 'nissan-kicks',
      year: 2022,
      cover: 'total',
      deductible: 'medio',
      insurer: 'BSE',
      department: 'Canelones',
      payment: 'cuotas',
      annualUyu: 42_000,
      clientId: 'cliente-de-prueba',
      website: '',
    })
    expect((body.pow as { number: number }).number).toEqual(expect.any(Number))
    expect(Object.keys(body).sort()).toEqual(
      [
        'annualUyu',
        'clientId',
        'cover',
        'deductible',
        'department',
        'insurer',
        'marketSlug',
        'payment',
        'pow',
        'website',
        'year',
      ].sort()
    )
    expect(host.querySelector('[data-testid="car-insurance-sent"]')).not.toBeNull()
    expect(track).toHaveBeenCalledWith('car_insurance_answer', {
      cover: 'total',
      payment: 'cuotas',
    })
  }, 10_000)

  it('el resumen dice cuántos dueños y en cuántos departamentos, sólo con agregados', async () => {
    fetchImpl = async url => {
      if (url === '/api/cars/seguro')
        return {
          items: [
            { cover: 'total', n: 7, departments: 3, p25: 30_000, median: 38_000, p75: 45_000 },
          ],
        }
      throw new Error(url)
    }
    const host = await mount()
    await settle()
    expect(host.querySelector('[data-testid="car-insurance-summary"]')!.textContent).toBe(
      'Todo riesgo: la mitad de 7 dueños, de 3 departamentos, paga entre $ 30.000 y $ 45.000 por año.'
    )
  })
})
