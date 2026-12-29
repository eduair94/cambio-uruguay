// @vitest-environment jsdom
import * as vue from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { compileComponent, evaluateComponent } from './helpers/sfc'

// Una fila de una lista corta de avisos (components/directory/ListingRow.vue): guardados y ocultos.
// Lleva a la ficha propia del catálogo; un catálogo sin ficha (cortadoras) lleva al aviso original,
// en otra pestaña y sin pasarle autoridad, como el título de su tarjeta.

const ListingRow = evaluateComponent(
  compileComponent('components/directory/ListingRow.vue', 'lr'),
  { useImageFallback: () => vue.ref(false) }
)

const QuickLink = evaluateComponent(compileComponent('components/directory/QuickLink.vue', 'ql'), {
  useRouter: () => ({ push: () => {} }),
})

const nuxtLink = vue.defineComponent({
  props: { to: { type: String, required: true } },
  setup:
    (props, { slots }) =>
    () =>
      vue.h('a', { href: props.to, 'data-nuxt-link': '' }, slots.default?.()),
})

let mounted: { app: vue.App; root: HTMLElement } | null = null
afterEach(() => {
  mounted?.app.unmount()
  mounted?.root.remove()
  mounted = null
})

function mountRow(props: Record<string, unknown>) {
  const app = vue.createApp({
    render: () => vue.h('ul', [vue.h(ListingRow, { title: 'Cortadora Gamma', ...props })]),
  })
  app.component('NuxtLink', nuxtLink)
  app.component('DirectoryQuickLink', QuickLink)
  app.component('VIcon', { render: () => vue.h('i') })
  const root = document.createElement('div')
  document.body.appendChild(root)
  app.mount(root)
  mounted = { app, root }
  return root.querySelector('.listing-row__main') as HTMLElement
}

describe('DirectoryListingRow', () => {
  it('en un ranking va primero qué es', () => {
    const main = mountRow({ price: 'US$ 9.000', meta: '2015', named: true })
    expect(main.querySelector('.listing-row__text')!.textContent).toBe(
      'Cortadora GammaUS$ 9.0002015'
    )
  })

  it('lo que se dice delante del precio va en su elemento, para que se traduzca solo', () => {
    const main = mountRow({ price: 'US$ 9.000', priceLabel: 'Pedía', named: true })
    const price = main.querySelector('.listing-row__text b')!
    expect(price.textContent).toBe('Pedía US$ 9.000')
    expect(price.querySelector('span')!.textContent).toBe('Pedía')
  })

  it('con ficha, enlaza a la ficha por el router', () => {
    const main = mountRow({ to: '/motos-usadas-uruguay/aviso/ml-1' })
    expect(main.hasAttribute('data-nuxt-link')).toBe(true)
    expect(main.getAttribute('href')).toBe('/motos-usadas-uruguay/aviso/ml-1')
  })

  it('sin ficha, abre el aviso original en otra pestaña y con nofollow', () => {
    const main = mountRow({ href: 'https://articulo.mercadolibre.com.uy/MLU-9' })
    expect(main.tagName).toBe('A')
    expect(main.hasAttribute('data-nuxt-link')).toBe(false)
    expect(main.getAttribute('href')).toBe('https://articulo.mercadolibre.com.uy/MLU-9')
    expect(main.getAttribute('target')).toBe('_blank')
    expect(main.getAttribute('rel')).toBe('nofollow noopener')
  })

  it('sin ficha propia y con ficha emergente, el toque la abre y el enlace queda para otra pestaña', () => {
    const open = vi.fn()
    const main = mountRow({
      href: 'https://articulo.mercadolibre.com.uy/MLU-9',
      quickView: true,
      onQuickView: open,
    })
    expect(main.getAttribute('href')).toBe('https://articulo.mercadolibre.com.uy/MLU-9')
    main.click()
    expect(open).toHaveBeenCalledOnce()
  })

  it('con la foto arriba en el teléfono sólo si hay foto', () => {
    const classes = (props: Record<string, unknown>) => {
      const list = mountRow({ photo: 'cover', ...props }).closest('li')!.className
      mounted!.app.unmount()
      mounted!.root.remove()
      mounted = null
      return list
    }
    expect(classes({ picture: 'https://x.uy/a.jpg' })).toContain('listing-row--photo')
    expect(classes({})).not.toContain('listing-row--photo')
  })

  it('sin destino es texto, no un enlace', () => {
    expect(mountRow({}).tagName).toBe('DIV')
  })
})
