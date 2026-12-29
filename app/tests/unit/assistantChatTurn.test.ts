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
import { memoryChatStore, type ChatStore } from '../../utils/assistantChatDb'
import { summaryOf, type AssistantChat } from '../../utils/assistantChats'

const APP = join(__dirname, '..', '..')
type Reply = { message: Record<string, unknown> }

/** Every module the chat imports with `~/`, as it is: only the network, Puter and the disk are doubles. */
const SOURCES = [
  'components/AssistantChat.vue',
  'components/assistant/Answer.vue',
  'components/assistant/Attach.vue',
  'components/assistant/Chats.vue',
  'composables/useAssistantChats.ts',
]
const MODULES: Record<string, object> = Object.fromEntries(
  await Promise.all(
    SOURCES.flatMap(file => [
      ...readFileSync(join(APP, file), 'utf8').matchAll(/from '~\/utils\/([\w-]+)'/g),
    ]).map(async ([, name]) => [`~/utils/${name}`, await import(`../../utils/${name}.ts`)] as const)
  )
)
/** What the browser keeps between visits. */
let disk: ChatStore
MODULES['~/utils/assistantChatDb'] = { openChatStore: async () => disk }
/** jsdom has no canvas: the picture comes out as it was named, or refused as the real one does. */
MODULES['~/utils/screenshotPrep'] = {
  prepareScreenshot: async (file: File) =>
    file.type.startsWith('image/') && file.type !== 'image/svg+xml'
      ? { dataUrl: `data:image/webp;base64,${btoa(file.name)}`, bytes: 9, width: 800, height: 600 }
      : 'type',
}

/** The session, and the account's side of the conversations. */
const session = vue.reactive({ ready: true, user: null as null | { uid: string } })
let account: AssistantChat[] = []
const authFetch = vi.fn(async (url: string, options: { method?: string; body?: AssistantChat }) => {
  if (options.method === 'PUT') {
    account = [...account.filter(chat => chat.id !== options.body!.id), options.body!]
    return { rev: 1 }
  }
  if (url.includes('/images/')) return { data: null }
  const id = url.split('/chats/')[1]
  if (id) return { chat: account.find(chat => chat.id === id), rev: 1 }
  return { chats: account.map(chat => ({ ...summaryOf(chat), rev: 1 })) }
})

type Messages = Record<string, unknown>
/** The component's own Spanish text. */
const useI18n = ({ messages }: { messages?: { es: Messages } } = {}) => ({
  locale: vue.ref('es'),
  t: (path: string, values: Record<string, unknown> = {}) =>
    String(
      path.split('.').reduce<unknown>((at, name) => (at as Messages)[name], messages?.es)
    ).replace(/\{(\w+)\}/g, (_, name) => String(values[name])),
})
const globals: Record<string, unknown> = {
  ...vue,
  useI18n,
  useAuthStore: () => session,
  useAuthFetch: () => ({ authFetch }),
  useOverlayHistory: () => {},
  useReturnFocus: () => () => {},
  useUndo: () => ({ offer: () => {} }),
  // Every page exists: the links of an answer stay as they are.
  useRouter: () => ({ resolve: () => ({ matched: [{}] }) }),
}

function evaluate(source: string): Record<string, unknown> {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  const names = Object.keys(globals).filter(name => /^[a-z]\w*$/i.test(name) && name !== 'default')
  new Function('exports', 'require', ...names, outputText)(
    exports,
    (id: string) => {
      if (id === 'vue') return vue
      if (id === 'vuetify')
        return { useDisplay: () => ({ xs: vue.ref(false), smAndDown: vue.ref(false) }) }
      if (id in MODULES) return MODULES[id]
      throw new Error(`Unexpected import: ${id}`)
    },
    ...names.map(name => globals[name])
  )
  return exports
}
function load(name: string): vue.Component {
  const filename = join(APP, 'components', name)
  const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
  const { content } = compileScript(descriptor, { id: name, inlineTemplate: true })
  return evaluate(content).default as vue.Component
}
globals.useAssistantChats = evaluate(
  readFileSync(join(APP, 'composables/useAssistantChats.ts'), 'utf8')
).useAssistantChats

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
            // As VBtn does: inside a form, one that does not say so is not the one that sends.
            type: attrs.type ?? (tag === 'button' ? 'button' : undefined),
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
const OWN = {
  AssistantSteps,
  AssistantAnswer: load('assistant/Answer.vue'),
  AssistantAttach: load('assistant/Attach.vue'),
  AssistantImages: load('assistant/Images.vue'),
  AssistantChats: load('assistant/Chats.vue'),
  AssistantConnect: load('assistant/Connect.vue'),
  HistoryRow: load('HistoryRow.vue'),
  RemoveBtn: load('RemoveBtn.vue'),
}

/** Puter as the visitor's session: each reply is what the model says; without one, it never answers. */
let replies: Reply[] = []
const chat = vi.fn(async (_messages: unknown) => replies.shift() ?? new Promise<Reply>(() => {}))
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

async function mount(props: object = {}): Promise<HTMLElement> {
  app = vue.createApp({ render: () => vue.h(AssistantChat, props) })
  app.config.warnHandler = () => {}
  for (const name of ['VCard', 'VAlert', 'VDialog', 'VIcon', 'VSpacer', 'VProgressCircular'])
    app.component(name, double('div'))
  app.component('VBtn', double('button'))
  app.component('VTextarea', textarea)
  for (const [name, component] of Object.entries(OWN)) app.component(name, component)
  for (const name of ['AssistantMark', 'AssistantBlocks']) app.component(name, double('span'))
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  await settle()
  return host
}

/** The page closes and opens again: what is left is what was on disk and in the tab's own memory. */
async function reload(props: object = {}) {
  app!.unmount()
  document.body.innerHTML = ''
  chat.mockClear()
  await mount(props)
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
  disk = memoryChatStore()
  account = []
  authFetch.mockClear()
  session.user = null
  sessionStorage.clear()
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

describe('adentro de una página', () => {
  const call = vi.fn(async (_name: string, _args: object) => ({
    text: 'Total: US$ 800.',
    isError: false,
    data: null,
  }))
  const workspace = {
    id: 'prueba',
    title: 'Contame qué PC querés',
    lead: 'Elijo las piezas.',
    suggestions: [{ text: 'Una PC para juegos', kicker: 'Desde cero', icon: 'mdi-laptop' }],
    mcpUrl: 'https://mcp.cambio-uruguay.com/mcp?toolsets=computadoras',
    tools: [{ name: 'pc_build_suggest', inputSchema: { type: 'object' } }],
    statuses: { pc_build_suggest: 'Armando la PC' },
    instructions: () => 'EN PANTALLA: 7 piezas',
    call,
  }
  const asksTheBuild: Reply = {
    message: {
      role: 'assistant',
      content: '',
      tool_calls: [
        {
          id: 'a',
          type: 'function',
          function: { name: 'pc_build_suggest', arguments: '{"presupuesto":800}' },
        },
      ],
    },
  }
  beforeEach(() => call.mockClear())

  it('la herramienta de la página corre acá, y el modelo sabe qué hay en pantalla', async () => {
    replies = [asksTheBuild, says('Listo.')]
    await mount({ workspace })
    document.querySelector<HTMLButtonElement>('.idea')!.click()
    await settle()
    expect(call).toHaveBeenCalledWith(
      'pc_build_suggest',
      { presupuesto: 800 },
      expect.any(AbortSignal)
    )
    expect(document.querySelector('.answer')!.textContent).toContain('Listo.')
    expect(JSON.stringify(chat.mock.calls[0])).toContain('EN PANTALLA: 7 piezas')
    expect(JSON.stringify(chat.mock.calls[0])).toContain('pc_build_suggest')
  })

  it('no ofrece lo que es de /asistente-ia, y guarda aparte su conversación', async () => {
    replies = [says('Listo.')]
    await mount({ workspace })
    await ask('Una PC para juegos')
    expect(document.querySelector('[data-testid=assistant-fullscreen-toggle]')).toBeNull()
    expect(button('Conversaciones')).toBeUndefined()
    expect(sessionStorage.getItem('cu_assistant_chat:prueba')).toBeTruthy()
    expect(sessionStorage.getItem('cu_assistant_chat')).toBeNull()
    // Another page's chat does not pick up this one, nor the other way round.
    sessionStorage.clear()
    await reload({ workspace })
    expect(document.querySelectorAll('.bubble')).toHaveLength(0)
  })
})

describe('las conversaciones guardadas', () => {
  const bubbles = () => [...document.querySelectorAll('.bubble')].map(el => el.textContent)
  const rows = () =>
    [...document.querySelectorAll('.history-row__label')].map(el => el.textContent?.trim())
  const openRow = async (index: number) => {
    document.querySelectorAll<HTMLElement>('.history-row__open')[index]!.click()
    await settle()
  }
  /** What the model received in the last call, without the instructions. */
  const sent = () =>
    (chat.mock.lastCall![0] as { role: string; content: string }[])
      .filter(message => message.role !== 'system')
      .map(message => `${message.role}: ${message.content}`)

  it('al recargar sigue entera, dice de cuándo son los datos, y la pregunta que viene la continúa', async () => {
    replies = [asksTwoSearches, says('Hay tres Citroën.')]
    await mount()
    await ask(QUESTION)
    expect(document.querySelector('[data-testid=assistant-read-at]')).toBeNull()
    await reload()
    expect(bubbles()).toEqual([QUESTION])
    expect(document.querySelector('.answer')!.textContent).toContain('Hay tres Citroën.')
    expect(document.querySelector('[data-testid=assistant-read-at]')!.textContent).toContain(
      'Datos leídos el'
    )
    replies = [says('El más nuevo es de 2015.')]
    await ask('¿Y el más nuevo?')
    expect(sent()[0]).toBe(`user: ${QUESTION}`)
    expect(sent()).toContain('assistant: Hay tres Citroën.')
    expect(sent().at(-1)).toBe('user: ¿Y el más nuevo?')
    expect(rows()).toEqual([QUESTION])
  })

  it('«Nueva conversación» deja la anterior en la lista, y se puede volver', async () => {
    replies = [says('Hay tres Citroën.')]
    await mount()
    await ask(QUESTION)
    button('Nueva conversación')!.click()
    await settle()
    expect(bubbles()).toEqual([])
    expect(rows()).toEqual([QUESTION])
    replies = [says('A 40.')]
    await ask('¿A cuánto está el dólar?')
    // The other conversation does not travel with this one.
    expect(sent()).toEqual(['user: ¿A cuánto está el dólar?'])
    expect(rows()).toEqual(['¿A cuánto está el dólar?', QUESTION])
    await openRow(1)
    expect(bubbles()).toEqual([QUESTION])
  })

  it('borrar la que se acaba de abrir desde la lista la saca de la pantalla', async () => {
    replies = [says('Hay tres Citroën.')]
    await mount()
    await ask(QUESTION)
    button('Nueva conversación')!.click()
    await settle()
    replies = [says('A 40.')]
    await ask('¿A cuánto está el dólar?')
    await openRow(1)
    expect(bubbles()).toEqual([QUESTION])
    button(`Borrar la conversación ${QUESTION}`)!.click()
    await settle()
    expect(rows()).toEqual(['¿A cuánto está el dólar?'])
    expect(bubbles()).toEqual([])
  })

  it('una conversación vacía no se guarda, y recargar en una nueva no trae la vieja', async () => {
    replies = [says('Hay tres Citroën.')]
    await mount()
    expect(rows()).toEqual([])
    await ask(QUESTION)
    button('Nueva conversación')!.click()
    await settle()
    await reload()
    expect(bubbles()).toEqual([])
    expect(rows()).toEqual([QUESTION])
  })

  it('cerrar la página a mitad de una respuesta deja la pregunta con «Reintentar»', async () => {
    await mount()
    await ask(QUESTION)
    await reload()
    expect(bubbles()).toEqual([QUESTION])
    expect(document.querySelectorAll('.step')).toHaveLength(0)
    expect(document.querySelector('[data-testid=assistant-unanswered]')).not.toBeNull()
    replies = [says('Hay tres Citroën.')]
    button('Reintentar')!.click()
    await settle()
    expect(bubbles()).toEqual([QUESTION])
    expect(document.querySelector('.answer')!.textContent).toContain('Hay tres Citroën.')
  })

  it('una pregunta que llega por enlace empieza la suya sin tocar la guardada', async () => {
    replies = [says('Hay tres Citroën.')]
    await mount()
    await ask(QUESTION)
    replies = [says('Hay dos apartamentos.')]
    await reload({ initialPrompt: 'Apartamentos en Pocitos' })
    expect(bubbles()).toEqual(['Apartamentos en Pocitos'])
    expect(rows()).toEqual(['Apartamentos en Pocitos', QUESTION])
  })

  it('con la cuenta, lo de este navegador pasa a ella; al salir no queda a la vista', async () => {
    replies = [says('Hay tres Citroën.')]
    await mount()
    await ask(QUESTION)
    session.user = { uid: 'ana' }
    await settle()
    expect(account.map(saved => saved.title)).toEqual([QUESTION])
    expect(bubbles()).toEqual([QUESTION])
    session.user = null
    await settle()
    expect(bubbles()).toEqual([])
    expect(rows()).toEqual([])
  })

  it('una respuesta que llega después de salir de la cuenta no se guarda en este navegador', async () => {
    session.user = { uid: 'ana' }
    await mount()
    await ask(QUESTION)
    session.user = null
    await settle()
    expect(bubbles()).toEqual([])
    await reload()
    expect(bubbles()).toEqual([])
    expect(rows()).toEqual([])
  })

  it('empezada con Puter, sigue con una clave de Gemini', async () => {
    replies = [says('Hay tres Citroën.')]
    await mount()
    await ask(QUESTION)
    localStorage.setItem('cu_gemini_key', 'clave-de-prueba')
    const site = globalThis.fetch
    const asked: { contents: unknown[] }[] = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (!String(url).includes('googleapis')) return site(url, init)
      if (!init?.body)
        return new Response(
          JSON.stringify({
            models: [
              { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
            ],
          })
        )
      asked.push(JSON.parse(String(init.body)))
      return new Response(
        JSON.stringify({
          candidates: [{ content: { role: 'model', parts: [{ text: 'El de 2015.' }] } }],
        })
      )
    })
    await reload()
    localStorage.clear()
    await ask('¿Y el más nuevo?')
    expect(asked[0]!.contents).toEqual([
      { role: 'user', parts: [{ text: QUESTION }] },
      { role: 'model', parts: [{ text: 'Hay tres Citroën.' }] },
      { role: 'user', parts: [{ text: '¿Y el más nuevo?' }] },
    ])
    expect([...document.querySelectorAll('.answer')].at(-1)!.textContent).toContain('El de 2015.')
  })
})

describe('las imágenes de una pregunta', () => {
  const file = (name: string, type = 'image/png') => new File(['x'], name, { type })
  const data = (name: string) => `data:image/webp;base64,${btoa(name)}`
  async function choose(...files: File[]) {
    const input = document.querySelector<HTMLInputElement>('input[type=file]')!
    Object.defineProperty(input, 'files', { value: files, configurable: true })
    Object.defineProperty(input, 'value', { value: '', writable: true, configurable: true })
    input.dispatchEvent(new Event('change'))
    await settle()
  }
  const waiting = () =>
    [...document.querySelectorAll<HTMLImageElement>('.attach__image')].map(img => img.src)
  const shown = () =>
    [...document.querySelectorAll<HTMLImageElement>('.images__image')].map(img => img.src)
  const failure = () => document.querySelector('[data-testid=assistant-image-error]')?.textContent
  /** The visitor's messages the model received last. */
  const sent = () =>
    (chat.mock.lastCall![0] as { role: string; content: unknown }[]).filter(
      message => message.role === 'user'
    )

  it('viaja con la pregunta, se ve en ella y sigue ahí al recargar', async () => {
    replies = [says('Es un Citroën C3.')]
    await mount()
    await choose(file('auto'))
    expect(waiting()).toEqual([data('auto')])
    await ask('¿Cuánto sale éste?')
    expect(sent().at(-1)!.content).toEqual([
      { type: 'text', text: '¿Cuánto sale éste?' },
      { type: 'image_url', image_url: { url: data('auto') } },
    ])
    expect(waiting()).toEqual([])
    expect(shown()).toEqual([data('auto')])
    await reload()
    expect(shown()).toEqual([data('auto')])
    // It goes back to the model with the question that follows.
    replies = [says('Sí, hay dos.')]
    await ask('¿Y más nuevo?')
    expect(JSON.stringify(sent()[0])).toContain(data('auto'))
  })

  it('alcanza con la imagen, sin escribir nada', async () => {
    replies = [says('Es una heladera.')]
    await mount()
    expect(button('Enviar')!.disabled).toBe(true)
    await choose(file('heladera'))
    expect(button('Enviar')!.disabled).toBe(false)
    await ask('')
    expect(document.querySelector('.bubble')).toBeNull()
    expect(document.querySelector('[data-testid=assistant-chat-title]')!.textContent).toBe('Imagen')
    expect(document.querySelector('.answer')!.textContent).toContain('Es una heladera.')
  })

  it('se quita antes de enviar, y no pasa de tres', async () => {
    await mount()
    await choose(file('a'), file('b'), file('c'), file('d'))
    expect(waiting()).toHaveLength(3)
    expect(failure()).toContain('hasta 3 imágenes')
    button('Quitar la imagen 2')!.click()
    await settle()
    expect(waiting()).toEqual([data('a'), data('c')])
    expect(failure()).toBeUndefined()
  })

  it('un archivo que no es una imagen se rechaza y lo dice', async () => {
    await mount()
    await choose(file('dibujo.svg', 'image/svg+xml'))
    expect(waiting()).toEqual([])
    expect(failure()).toContain('JPG, PNG, WebP o GIF')
  })

  it('pegada también entra; un texto copiado con su dibujo, no', async () => {
    await mount()
    const paste = async (text: string) => {
      const event = new Event('paste', { bubbles: true, cancelable: true })
      Object.assign(event, { clipboardData: { files: [file('pegada')], getData: () => text } })
      document.querySelector('textarea')!.dispatchEvent(event)
      await settle()
      return event.defaultPrevented
    }
    expect(await paste('una celda copiada')).toBe(false)
    expect(waiting()).toEqual([])
    expect(await paste('')).toBe(true)
    expect(waiting()).toEqual([data('pegada')])
  })

  it('«Reintentar» manda otra vez la misma imagen', async () => {
    await mount()
    await choose(file('auto'))
    await ask('¿Cuánto sale éste?')
    button('Detener')!.click()
    await settle()
    replies = [says('Diez mil.')]
    button('Reintentar')!.click()
    await settle()
    expect(JSON.stringify(sent().at(-1))).toContain(data('auto'))
    expect(shown()).toEqual([data('auto')])
  })

  it('si no hay lugar para guardarla lo dice, y la conversación se guarda igual', async () => {
    disk = { ...memoryChatStore(), persistent: true }
    disk.putImage = () => Promise.reject(new Error('QuotaExceededError'))
    replies = [says('Es un Citroën C3.')]
    await mount()
    await choose(file('auto'))
    await ask('¿Cuánto sale éste?')
    expect(document.querySelector('.chat-error')!.textContent).toContain('no tiene lugar')
    await reload()
    expect(document.querySelector('.bubble')!.textContent).toBe('¿Cuánto sale éste?')
    expect(document.querySelector('.images')!.textContent).toContain('ya no está guardada')
  })
})
