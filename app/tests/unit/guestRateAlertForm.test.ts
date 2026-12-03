// @vitest-environment jsdom
// El formulario de la alerta sin cuenta (components/GuestRateAlert.vue), montado con Vuetify de
// verdad: que la prueba de trabajo se resuelva sola, que el pedido lleve lo que el servidor valida
// (server/api/alerts/subscribe.post.ts) y que una prueba rechazada se pida de nuevo una vez.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import * as vue from 'vue'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as pow from '../../utils/proofOfWork'
import { createChallenge, powKey } from '../../server/utils/proofOfWork'
import { readerFollowUpMessages } from '../../i18n/locales/readerFollowUp'

const require = createRequire(import.meta.url)
const { createVuetify, components } = require('vuetify/dist/vuetify.js')

const filename = resolve(__dirname, '../../components/GuestRateAlert.vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
const script = compileScript(descriptor, { id: 'guest-rate-alert', inlineTemplate: true }).content

const key = powKey('k')!

function load(fetchImpl: (url: string, opts?: any) => Promise<unknown>) {
  const { outputText } = ts.transpileModule(script, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const messages = readerFollowUpMessages.es as Record<string, string>
  const track = vi.fn()
  const context: Record<string, unknown> = {
    ...vue,
    exports: {} as any,
    require: (name: string) => {
      // Los componentes de Vuetify salen del build de Vuetify, como en comboboxA11y.test.ts.
      if (name === 'vue')
        return {
          ...vue,
          resolveComponent: (n: string) => components[n] ?? vue.resolveComponent(n),
        }
      if (name === '~/utils/proofOfWork') return pow
      throw new Error(`Unexpected import: ${name}`)
    },
    useI18n: () => ({
      t: (k: string) => messages[k.replace('readerFollowUp.', '')] ?? k,
      locale: vue.ref('es'),
    }),
    useRoute: () => ({ path: '/dolar-hoy' }),
    useTrack: () => track,
    $fetch: vi.fn(fetchImpl),
    setTimeout,
    Promise,
    Date,
    Number,
    Math,
    String,
    Object,
    AbortController,
    TextEncoder,
    Array,
    Uint8Array,
    Error,
    globalThis,
  }
  runInNewContext(outputText, context)
  return { component: (context.exports as any).default, fetch: context.$fetch as any, track }
}

function stubBrowser() {
  const g = globalThis as any
  g.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  g.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  }
  window.matchMedia ??= (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  })) as any
  g.visualViewport ??= new EventTarget()
}

function mount(component: any) {
  stubBrowser()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = vue.createApp({ render: () => vue.h(components.VApp, null, () => vue.h(component)) })
  app.use(createVuetify())
  app.mount(host)
  return host
}

const flush = async (ms = 0) => {
  await new Promise(r => setTimeout(r, ms))
  await vue.nextTick()
}

function type(host: HTMLElement, selector: string, value: string) {
  const input = host.querySelector<HTMLInputElement>(`[data-testid="${selector}"] input`)!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('GuestRateAlert', () => {
  it('propone el precio de hoy, resuelve la prueba y pide la alerta', async () => {
    const { component, fetch, track } = load(async (url, opts) => {
      if (url === '/api/og-rate') return { buy: 40.1, sell: 42.37 }
      if (url === '/api/pow/challenge') return createChallenge(key, Date.now(), 300)
      if (url === '/api/alerts/subscribe') return { ok: true }
      throw new Error(url + JSON.stringify(opts))
    })
    const host = mount(component)
    await flush(10)
    // Comprar dólares: el precio de partida es la mejor venta de hoy.
    expect(
      host.querySelector<HTMLInputElement>('[data-testid="guest-alert-target"] input')!.value
    ).toBe('42.37')

    host.querySelector('form')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    type(host, 'guest-alert-email', 'ana@example.com')
    host.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flush(pow.POW_MIN_AGE_MS + 600)

    const call = fetch.mock.calls.find((c: any[]) => c[0] === '/api/alerts/subscribe')
    expect(call[1].body).toMatchObject({
      email: 'ana@example.com',
      currency: 'USD',
      intent: 'buy',
      target: 42.37,
      locale: 'es',
      website: '',
    })
    expect(call[1].body.pow.number).toEqual(expect.any(Number))
    expect(host.querySelector('[data-testid="guest-alert-sent"]')).not.toBeNull()
    expect(track).toHaveBeenCalledWith('guest_alert_requested', expect.any(Object))
  }, 10_000)

  it('una prueba rechazada se pide de nuevo una sola vez', async () => {
    let posts = 0
    const { component, fetch } = load(async url => {
      if (url === '/api/og-rate') return { buy: null, sell: null }
      if (url === '/api/pow/challenge') return createChallenge(key, Date.now(), 200)
      if (url === '/api/alerts/subscribe') {
        posts++
        if (posts === 1)
          throw Object.assign(new Error('x'), {
            statusCode: 403,
            statusMessage: 'Forbidden',
            data: { statusMessage: 'bot-check:expired' },
          })
        return { ok: true }
      }
      throw new Error(url)
    })
    const host = mount(component)
    await flush(10)
    type(host, 'guest-alert-target', '40')
    type(host, 'guest-alert-email', 'ana@example.com')
    host.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flush(2 * (pow.POW_MIN_AGE_MS + 600))
    expect(posts).toBe(2)
    expect(fetch.mock.calls.filter((c: any[]) => c[0] === '/api/pow/challenge')).toHaveLength(2)
    expect(host.querySelector('[data-testid="guest-alert-sent"]')).not.toBeNull()
  }, 15_000)

  it('sin correo no pide nada y dice qué revisar', async () => {
    const { component, fetch } = load(async url => {
      if (url === '/api/og-rate') return { buy: 40, sell: 42 }
      throw new Error(url)
    })
    const host = mount(component)
    await flush(10)
    host.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flush(10)
    expect(fetch.mock.calls.map((c: any[]) => c[0])).toEqual(['/api/og-rate'])
    expect(host.textContent).toContain('Revisá el correo y el precio.')
  })
})
