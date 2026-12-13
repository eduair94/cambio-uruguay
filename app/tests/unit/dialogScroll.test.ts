// @vitest-environment jsdom
import { createRequire } from 'node:module'
import { createApp, h, nextTick, ref, Suspense } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VUETIFY_BLUEPRINT } from '../../utils/vuetifyBlueprint'

const require = createRequire(import.meta.url)
const { components, createVuetify } = require('vuetify/dist/vuetify.js')
const html = document.documentElement
const locked = () => html.classList.contains('v-overlay-scroll-blocked')
const tick = () => vi.advanceTimersByTimeAsync(10)

// SSR de Vuetify posterga el Teleport hasta onMounted. En Nuxt eso puede esperar a otro
// componente de la página, aunque el diálogo ya esté activo (Sentry BACKEND-13).
function mountDialog(kind: 'VDialog' | 'VBottomSheet', suspended: boolean, allowScroll = false) {
  const open = ref(true)
  const activator = document.body.appendChild(document.createElement('button'))
  const ready = Promise.withResolvers<undefined>()
  const sibling = {
    async setup() {
      await ready.promise
      return () => h('p')
    },
  }
  const app = createApp(() =>
    h(Suspense, null, {
      default: () =>
        h('div', [
          h(
            components[kind],
            {
              activator,
              modelValue: open.value,
              transition: false,
              ...(allowScroll ? { scrollStrategy: 'none' as const } : {}),
            },
            () => h('button', 'Cerrar')
          ),
          suspended ? h(sibling) : null,
        ]),
    })
  )
  const errors: unknown[] = []
  app.config.errorHandler = error => errors.push(error)
  app.use(createVuetify({ ssr: true, blueprint: VUETIFY_BLUEPRINT }))
  app.mount(document.body.appendChild(document.createElement('div')))
  return { app, open, errors, activator, resume: () => ready.resolve(undefined) }
}

describe('el bloqueo de scroll del diálogo', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.stubGlobal('visualViewport', new EventTarget())
    html.style.overflowY = 'scroll'
    html.scrollTop = 125
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    html.style.overflowY = ''
    html.scrollTop = 0
    document.body.replaceChildren()
  })

  it.each([
    ['VDialog', false],
    ['VDialog', true],
    ['VBottomSheet', true],
  ] as const)('%s restaura la posición (Suspense %s)', async (kind, suspended) => {
    const { app, errors, resume } = mountDialog(kind, suspended)
    try {
      await tick()
      expect(errors).toEqual([])
      expect(locked()).toBe(!suspended)
      resume()
      await tick()
      expect(locked()).toBe(true)
      html.scrollTop = 0
    } finally {
      app.unmount()
    }
    expect(locked()).toBe(false)
    expect(html.scrollTop).toBe(125)
    expect(errors).toEqual([])
  })

  it('si se cerró durante la espera, sólo bloquea al reabrirlo', async () => {
    const { app, open, errors, resume, activator } = mountDialog('VDialog', true)
    try {
      await tick()
      open.value = false
      await nextTick()
      resume()
      await tick()
      expect(locked()).toBe(false)
      open.value = true
      await tick()
      expect(locked()).toBe(true)
      document.querySelector<HTMLButtonElement>('.v-dialog button')!.focus()
      open.value = false
      await tick()
      expect(locked()).toBe(false)
      expect(document.activeElement).toBe(activator)
      expect(errors).toEqual([])
    } finally {
      app.unmount()
    }
    expect(locked()).toBe(false)
  })

  it('respeta scroll-strategy="none" del filtro de alquileres', async () => {
    const { app, errors } = mountDialog('VDialog', false, true)
    try {
      await tick()
      expect(locked()).toBe(false)
      expect(errors).toEqual([])
    } finally {
      app.unmount()
    }
  })
})
