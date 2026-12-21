// El foco vuelve a quien abrió un popup que la página abre por v-model, también cuando el popup se
// monta ya abierto (las condiciones de /descuentos-con-tarjeta-uruguay: `v-if` + `v-model` en el
// mismo clic). Antes de `immediate` el watcher nunca veía el cambio a abierto y Escape dejaba el
// foco en <body>.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { useReturnFocus } from '../../composables/useReturnFocus'

class FakeElement {
  focused = 0
  focus() {
    this.focused++
  }
}

function stubDom(active: FakeElement | null) {
  const body = new FakeElement()
  vi.stubGlobal('HTMLElement', FakeElement)
  vi.stubGlobal('document', { body, activeElement: active ?? body })
  return body
}

afterEach(() => vi.unstubAllGlobals())

describe('useReturnFocus', () => {
  it('devuelve el foco al botón cuando el popup se monta ya abierto', () => {
    const button = new FakeElement()
    stubDom(button)
    const restore = useReturnFocus(ref(true))
    restore()
    expect(button.focused).toBe(1)
  })

  it('devuelve el foco a lo que lo tenía al abrir', async () => {
    const button = new FakeElement()
    stubDom(button)
    const open = ref(false)
    const restore = useReturnFocus(open)
    open.value = true
    await nextTick()
    restore()
    expect(button.focused).toBe(1)
    restore()
    expect(button.focused).toBe(1)
  })

  it('sin nada enfocado usa el respaldo', () => {
    stubDom(null)
    const fallback = new FakeElement()
    const restore = useReturnFocus(ref(true), () => fallback as unknown as HTMLElement)
    restore()
    expect(fallback.focused).toBe(1)
  })
})
