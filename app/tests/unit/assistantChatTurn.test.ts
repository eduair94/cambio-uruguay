// @vitest-environment jsdom
// El turno del asistente en el componente real (components/AssistantChat.vue), con Vuetify, Puter y el
// buscador reemplazados por dobles. Nació del «Trancado» del 22/12/2026: dos «Buscando autos» girando
// para siempre, el envío apagado y ninguna salida.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const APP = join(__dirname, '..', '..')
type Reply = { message: Record<string, unknown> }

/** Every module the chat imports with `~/`, as it is: only the network and Puter are doubles. */
const MODULES = Object.fromEntries(
  await Promise.all(
    [
      ...readFileSync(join(APP, 'components/AssistantChat.vue'), 'utf8').matchAll(
        /from '~\/utils\/([\w-]+)'/g
      ),
    ].map(async ([, name]) => [`~/utils/${name}`, await import(`../../utils/${name}.ts`)] as const)
  )
)

function load(name: string): vue.Component {
  const filename = join(APP, 'components', name)
  const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
  const { content } = compileScript(descriptor, { id: name, inlineTemplate: true })
  const { outputText } = ts.transpileModule(content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {} as { default: vue.Component }
  const globals = { ...vue, useI18n: () => ({ locale: vue.ref('es') }) }
  const names = Object.keys(globals).filter(key => /^[a-z]\w*$/i.test(key) && key !== 'default')
  new Function('exports', 'require', ...names, outputText)(
    exports,
    (id: string) => {
      if (id === 'vue') return vue
      if (id === 'vuetify') return { useDisplay: () => ({ xs: vue.ref(false) }) }
      if (id in MODULES) return MODULES[id]
      throw new Error(`Unexpected import: ${id}`)
    },
    ...names.map(key => globals[key as keyof typeof globals])
  )
  return exports.default
}

const double = (tag: string) =>
  vue.defineComponent({
    inheritAttrs: false,
    setup:
      (_, { attrs, slots }) =>
      () =>
        vue.h(
          tag,
          {
            class: attrs.class,
            type: attrs.type,
            disabled: attrs.disabled || undefined,
            'data-testid': attrs['data-testid'],
            'aria-label': attrs['aria-label'],
            onClick: attrs.onClick,
          },
          slots.default?.()
        ),
  })
const textarea = vue.defineComponent({
  props: { modelValue: { type: String, default: '' } },
  emits: ['update:modelValue'],
  setup:
    (props, { emit, expose }) =>
    () => {
      expose({ focus: () => {} })
      return vue.h('textarea', {
        value: props.modelValue,
        onInput: (event: Event) =>
          emit('update:modelValue', (event.target as HTMLTextAreaElement).value),
      })
    },
})

const AssistantChat = load('AssistantChat.vue')
const AssistantSteps = load('assistant/Steps.vue')

/** Puter as the visitor's session: each reply is what the model says; without one, it never answers. */
let replies: Reply[] = []
const chat = vi.fn(async () => replies.shift() ?? new Promise<Reply>(() => {}))
const puter = {
  auth: {
    isSignedIn: () => true,
    getUser: async () => ({ username: 'prueba' }),
    signIn: async () => ({ username: 'prueba' }),
    signOut: vi.fn(),
  },
  ai: { chat },
}
/** What the site's tools answer; replaced by a test that needs them slow. */
let toolAnswer: () => Promise<object>

const search = (id: string) => ({
  id,
  type: 'function',
  function: { name: 'search_used_cars', arguments: '{"brand":"citroen"}' },
})
const asksTwoSearches: Reply = {
  message: { role: 'assistant', content: '', tool_calls: [search('a'), search('b')] },
}
const says = (content: string): Reply => ({ message: { role: 'assistant', content } })

let app: vue.App | null = null
const settle = async () => {
  for (let i = 0; i < 12; i++) await vi.advanceTimersByTimeAsync(1)
}

async function mount(): Promise<HTMLElement> {
  app = vue.createApp({ render: () => vue.h(AssistantChat) })
  app.config.warnHandler = () => {}
  for (const name of ['VCard', 'VAlert', 'VDialog', 'VIcon', 'VSpacer', 'VProgressCircular'])
    app.component(name, double('div'))
  app.component('VBtn', double('button'))
  app.component('VTextarea', textarea)
  app.component('AssistantSteps', AssistantSteps)
  for (const name of ['AssistantMark', 'AssistantBlocks']) app.component(name, double('span'))
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  await settle()
  return host
}

const button = (name: string) =>
  [...document.querySelectorAll('button')].find(
    b => b.textContent?.trim() === name || b.getAttribute('aria-label') === name
  )
async function ask(text: string) {
  const box = document.querySelector('textarea')!
  box.value = text
  box.dispatchEvent(new Event('input'))
  await vue.nextTick()
  document.querySelector('form.composer')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await settle()
}
const stepStates = () =>
  [...document.querySelectorAll('.step')].map(li => (li as HTMLElement).className)
const QUESTION = 'Buscar auto citroen con presupuesto de 10 mil dólares'

beforeEach(() => {
  vi.useFakeTimers()
  replies = []
  chat.mockClear()
  toolAnswer = async () => ({ content: [{ type: 'text', text: '3 autos' }] })
  Element.prototype.scrollIntoView = () => {}
  ;(window as unknown as { puter: unknown }).puter = puter
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const { id, method } = JSON.parse(String(init.body))
    const result =
      method === 'initialize'
        ? { instructions: 'Buscá.' }
        : method === 'tools/list'
          ? { tools: [{ name: 'search_used_cars', inputSchema: { type: 'object' } }] }
          : await toolAnswer()
    return new Response(JSON.stringify({ jsonrpc: '2.0', id, result }))
  })
})
afterEach(() => {
  app?.unmount()
  app = null
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('un turno que no avanza', () => {
  it('las búsquedas terminadas muestran su tilde y el paso que sigue, no dos ruedas', async () => {
    replies = [asksTwoSearches]
    await mount()
    await ask(QUESTION)
    expect(chat).toHaveBeenCalledTimes(2)
    expect(stepStates()).toEqual(['step done', 'step done', 'step running'])
    expect(document.querySelector('.progress')!.textContent).toContain('Armando la respuesta')
  })

  it('la IA que no contesta deja la pregunta marcada, y «Reintentar» la vuelve a hacer', async () => {
    replies = [asksTwoSearches]
    await mount()
    await ask(QUESTION)
    await vi.advanceTimersByTimeAsync(90_000)
    await settle()
    expect(document.querySelector('.bubble')!.textContent).toBe(QUESTION)
    expect(document.querySelector('[data-testid=assistant-unanswered]')!.textContent).toContain(
      'La IA no contestó'
    )
    expect(document.querySelectorAll('.step')).toHaveLength(0)
    replies = [says('Hay tres Citroën.')]
    button('Reintentar')!.click()
    await settle()
    expect(document.querySelectorAll('.bubble')).toHaveLength(1)
    expect(document.querySelector('[data-testid=assistant-unanswered]')).toBeNull()
    expect(document.querySelector('.answer')!.textContent).toContain('Hay tres Citroën.')
  })

  it('«Detener» corta una búsqueda colgada y se puede seguir preguntando', async () => {
    replies = [asksTwoSearches]
    toolAnswer = () => new Promise(() => {})
    await mount()
    await ask(QUESTION)
    expect(stepStates()).toEqual(['step running'])
    button('Detener')!.click()
    await settle()
    expect(button('Detener')).toBeUndefined()
    expect(document.querySelector('[data-testid=assistant-unanswered]')!.textContent).toContain(
      'Detuviste la respuesta.'
    )
    // The model was not asked to explain the stop.
    expect(chat).toHaveBeenCalledTimes(1)
    replies = [says('Otra cosa.')]
    await ask('Otra pregunta')
    expect(document.querySelector('.answer')!.textContent).toContain('Otra cosa.')
  })

  it('lo que se escribe mientras responde no se pierde', async () => {
    replies = [asksTwoSearches]
    await mount()
    await ask(QUESTION)
    const box = document.querySelector('textarea')!
    expect(box.disabled).toBe(false)
    box.value = 'y ahora diésel'
    box.dispatchEvent(new Event('input'))
    await vi.advanceTimersByTimeAsync(90_000)
    await settle()
    expect(document.querySelector('textarea')!.value).toBe('y ahora diésel')
  })

  it('una sesión caída vuelve al botón de entrar con la pregunta guardada', async () => {
    await mount()
    chat.mockRejectedValueOnce({ status: 401, message: 'Unauthorized' })
    await ask(QUESTION)
    expect(button('Empezar')).toBeDefined()
    expect(document.querySelector('[data-testid=assistant-pending-prompt]')!.textContent).toContain(
      QUESTION
    )
    expect(puter.auth.signOut).toHaveBeenCalled()
  })
})
