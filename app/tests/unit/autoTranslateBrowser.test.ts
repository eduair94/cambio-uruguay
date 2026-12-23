// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { segmentKey } from '~/utils/autoTranslate'

const key = (text: string) => segmentKey(text).hash

describe('lo que aparece después de cargar también se traduce', () => {
  const memory: Record<string, string> = {}
  const asked: string[][] = []
  const observers: MutationObserver[] = []
  const Native = MutationObserver
  beforeEach(async () => {
    vi.resetModules()
    vi.useFakeTimers()
    asked.length = 0
    Object.assign(memory, { [key('Cerrar')]: 'Fermer', [key('Elegí una sección')]: 'Choisissez' })
    const state = {
      value: { locale: 'fr', path: '/a', translated: ['fr'], embargoed: false, map: {} },
    }
    vi.stubGlobal(
      'MutationObserver',
      class extends Native {
        constructor(run: MutationCallback) {
          super(run)
          observers.push(this)
        }
      }
    )
    vi.stubGlobal('defineNuxtPlugin', (plugin: unknown) => plugin)
    vi.stubGlobal('useState', () => state)
    vi.stubGlobal('injectHead', () => ({ hooks: { hook: () => {}, callHook: () => {} } }))
    vi.stubGlobal('useRouter', () => ({ beforeEach: () => {}, afterEach: () => {} }))
    vi.stubGlobal('$fetch', async (_url: string, { body }: { body: { hashes: string[] } }) => {
      asked.push(body.hashes)
      const map = Object.fromEntries(
        body.hashes.filter(hash => memory[hash]).map(hash => [hash, memory[hash]])
      )
      return { map, translated: ['fr'], embargoed: false }
    })
    const plugin = (await import('~/plugins/auto-translate')).default as unknown as {
      setup: (app: { hook: () => void }) => void
    }
    plugin.setup({ hook: () => {} })
  })
  afterEach(() => {
    for (const observer of observers.splice(0)) observer.disconnect()
    document.body.replaceChildren()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  const settle = () => vi.advanceTimersByTimeAsync(400)
  const open = (html: string) => {
    const popup = document.createElement('div')
    popup.innerHTML = html
    document.body.append(popup)
    return popup
  }

  it('un popup que se abre pide sus textos y los muestra traducidos', async () => {
    const popup = open('<h2>Elegí una sección</h2><button aria-label="Cerrar"></button>')
    await settle()
    expect(popup.querySelector('h2')!.textContent).toBe('Choisissez')
    expect(popup.querySelector('button')!.getAttribute('aria-label')).toBe('Fermer')
    expect(asked).toHaveLength(1)
  })

  it('no vuelve a pedir lo que ya escribió ni lo que ya preguntó', async () => {
    open('<h2>Elegí una sección</h2><p>Un texto sin traducir</p>')
    await settle()
    open('<h2>Elegí una sección</h2><p>Un texto sin traducir</p>')
    await settle()
    expect(asked).toEqual([[key('Elegí una sección'), key('Un texto sin traducir')]])
    expect(document.body.textContent).not.toContain('Elegí')
  })
})
