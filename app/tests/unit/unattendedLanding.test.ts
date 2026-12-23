// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GESTURE_EVENTS, adsWaitForGesture, onFirstGesture } from '../../utils/unattendedLanding'

// 20–22/12/2026: 50.000 de 52.000 sesiones eran un programa (Chrome de escritorio en inglés, sin
// referente, una página, ningún gesto) y todas corrían el código de AdSense.
const crawler = { referrer: '', language: 'en-US', touchPoints: 0 }

describe('adsWaitForGesture', () => {
  it('espera con la firma del rastreador', () => {
    expect(adsWaitForGesture(crawler)).toBe(true)
    expect(adsWaitForGesture({ ...crawler, language: 'en' })).toBe(true)
  })

  it.each([
    ['un navegador en español', { language: 'es-UY' }],
    ['uno en portugués', { language: 'pt-BR' }],
    ['un teléfono en inglés', { touchPoints: 5 }],
    ['quien llega de Google', { referrer: 'https://www.google.com/' }],
    ['quien llega de ChatGPT', { referrer: 'https://chatgpt.com/' }],
    ['un navegador que no dice su idioma', { language: '' }],
  ])('no toca a %s', (_who, change) => {
    expect(adsWaitForGesture({ ...crawler, ...change })).toBe(false)
  })
})

describe('onFirstGesture', () => {
  afterEach(() => vi.restoreAllMocks())

  /** jsdom marks every dispatched event as untrusted, as a browser does with a page script's. */
  const gesture = (name: string, isTrusted: boolean) => {
    const event = new Event(name)
    if (isTrusted) Object.defineProperty(event, 'isTrusted', { value: true })
    return event
  }
  /** jsdom defines isTrusted on the instance, so a trusted event is a stand-in with that field. */
  function target() {
    const listeners = new Map<string, (event: Event) => void>()
    return {
      listeners,
      fire: (name: string, isTrusted = true) =>
        listeners.get(name)?.({ type: name, isTrusted } as Event),
      node: {
        addEventListener: (name: string, fn: (event: Event) => void) => listeners.set(name, fn),
        removeEventListener: (name: string) => listeners.delete(name),
      } as unknown as EventTarget,
    }
  }

  it.each([...GESTURE_EVENTS])('avisa con %s, una sola vez, y deja de escuchar', name => {
    const done = vi.fn()
    const { node, fire, listeners } = target()
    onFirstGesture(node, done)
    fire(name)
    expect(done).toHaveBeenCalledTimes(1)
    expect(listeners.size).toBe(0)
  })

  it('no cuenta un evento que inventó un script ni el desplazamiento solo', () => {
    const done = vi.fn()
    onFirstGesture(window, done)
    window.dispatchEvent(gesture('pointermove', false))
    window.dispatchEvent(gesture('scroll', false))
    expect(done).not.toHaveBeenCalled()
    expect(GESTURE_EVENTS).not.toContain('scroll')
  })
})

describe('el cargador de AdSense', () => {
  const read = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')

  it('decide la espera antes de dejar entrar al código de anuncios', () => {
    expect(read('app.vue')).toMatch(
      /holdUntilGesture\(\)\s*rememberLanding\([^\n]*\n\s*hydrated\.value = true/
    )
  })

  it('frena sólo el cargador: los espacios conservan su lugar', () => {
    const source = read('composables/useAds.ts')
    const loader = source.slice(
      source.indexOf('const scriptAllowed'),
      source.indexOf('const slotIdFor')
    )
    const units = source.slice(source.indexOf('const canRender'))
    expect(loader).toContain('!awaitingGesture.value')
    expect(units).not.toContain('awaitingGesture')
  })
})
