// @vitest-environment jsdom
import * as vue from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { compileComponent, evaluateComponent } from './helpers/sfc'

// La foto de una tarjeta de catálogo (components/directory/CardPhoto.vue) sobre el enlace que
// comparte con el título (components/directory/QuickLink.vue): un toque abre la vista rápida. El
// enlace se queda en el href: Ctrl/Cmd/Shift o el botón del medio lo abren como siempre, y un
// buscador ve el mismo enlace de antes.

const pushed: string[] = []
const QuickLink = evaluateComponent(compileComponent('components/directory/QuickLink.vue', 'ql'), {
  useRouter: () => ({ push: (path: string) => pushed.push(path) }),
})
const CardPhoto = evaluateComponent(compileComponent('components/directory/CardPhoto.vue', 'cp'), {
  useI18n: () => ({
    t: (key: string, values: { title: string }) => `${key}:${values.title}`,
  }),
})

/** NuxtLink con `custom`: entrega el href al slot, como el de verdad. */
const nuxtLink = vue.defineComponent({
  props: { to: { type: String, required: true }, custom: Boolean },
  setup:
    (props, { slots }) =>
    () =>
      props.custom
        ? slots.default?.({ href: props.to })
        : vue.h('a', { href: props.to }, slots.default?.()),
})

const FICHA = '/motos-usadas-uruguay/aviso/ml-moto'
const ORIGINAL = 'https://articulo.mercadolibre.com.uy/MLU-cortadora'

let mounted: { app: vue.App; root: HTMLElement } | null = null
afterEach(() => {
  mounted?.app.unmount()
  mounted?.root.remove()
  mounted = null
  pushed.length = 0
})

function mountPhoto(props: Record<string, unknown>) {
  const opened: number[] = []
  const app = vue.createApp({
    render: () =>
      vue.h(
        CardPhoto,
        { title: 'Honda Wave', class: 'card__photo', onQuickView: () => opened.push(1), ...props },
        () => vue.h('img', { alt: '' })
      ),
  })
  app.component('NuxtLink', nuxtLink)
  app.component('DirectoryQuickLink', QuickLink)
  const root = document.createElement('div')
  document.body.appendChild(root)
  app.mount(root)
  mounted = { app, root }
  const photo = root.querySelector('a') as HTMLAnchorElement
  const click = (init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })
    photo.dispatchEvent(event)
    return event
  }
  return { photo, opened, click }
}

describe('la foto de una tarjeta con ficha propia', () => {
  it('abre la vista rápida con un toque y no navega', () => {
    const view = mountPhoto({ to: FICHA, quickView: true })
    const event = view.click()
    expect(view.opened).toHaveLength(1)
    expect(event.defaultPrevented).toBe(true)
    expect(pushed).toEqual([])
    expect(view.photo.getAttribute('aria-haspopup')).toBe('dialog')
    expect(view.photo.getAttribute('aria-label')).toBe('quick:Honda Wave')
    expect(view.photo.classList.contains('card__photo')).toBe(true)
    expect(view.photo.querySelector('img')).not.toBeNull()
  })

  it('conserva el enlace a la ficha y lo respeta con Ctrl, Cmd, Shift o el botón del medio', () => {
    const view = mountPhoto({ to: FICHA, quickView: true })
    expect(view.photo.getAttribute('href')).toBe(FICHA)
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      const event = view.click(init)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(view.opened).toEqual([])
  })

  it('sin vista rápida (otras listas) sigue llevando a la ficha', () => {
    const view = mountPhoto({ to: FICHA, quickView: false })
    view.click()
    expect(view.opened).toEqual([])
    expect(pushed).toEqual([FICHA])
    expect(view.photo.hasAttribute('aria-haspopup')).toBe(false)
    expect(view.photo.getAttribute('aria-label')).toBe('Honda Wave')
  })
})

describe('la foto de una tarjeta que sólo enlaza al aviso original', () => {
  it('abre la vista rápida con un toque y deja el aviso en otra pestaña para Ctrl', () => {
    const view = mountPhoto({ href: ORIGINAL, quickView: true })
    expect(view.photo.getAttribute('href')).toBe(ORIGINAL)
    expect(view.photo.getAttribute('target')).toBe('_blank')
    expect(view.click().defaultPrevented).toBe(true)
    expect(view.click({ ctrlKey: true }).defaultPrevented).toBe(false)
    expect(view.opened).toHaveLength(1)
  })

  it('sin vista rápida es el enlace de siempre: el navegador lo abre', () => {
    const view = mountPhoto({ href: ORIGINAL, quickView: false })
    expect(view.click().defaultPrevented).toBe(false)
    expect(pushed).toEqual([])
  })
})
