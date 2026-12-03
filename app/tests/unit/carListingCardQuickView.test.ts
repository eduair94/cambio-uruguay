// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as carsUtils from '../../utils/cars'
import * as carOwnershipUtils from '../../utils/carOwnership'
import * as carSafety from '../../utils/carSafety'
import type { PublicCarListing } from '../../utils/carsPublic'

// La foto de la tarjeta de autos abre la vista rápida (comp aprobado el 2026-12-02) y el título
// sigue yendo a la ficha. El enlace a la ficha se queda en el href de la foto: Ctrl/Cmd/Shift o el
// botón del medio abren la ficha como siempre, y un buscador ve el mismo enlace de antes.

const APP = join(__dirname, '..', '..')
const filename = join(APP, 'components/cars/ListingCard.vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })

const pushed: string[] = []

function loadCard(): vue.Component {
  const { content } = compileScript(descriptor, { id: 'car-card-qv', inlineTemplate: true })
  const { outputText } = ts.transpileModule(content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {} as { default: vue.Component }
  new Function(
    'exports',
    'require',
    'ref',
    'computed',
    'useLocalePath',
    'useRouter',
    'useCarEconomyUnit',
    outputText
  )(
    exports,
    (name: string) => {
      if (name === 'vue') return vue
      if (name === '~/utils/cars') return carsUtils
      if (name === '~/utils/carOwnership') return carOwnershipUtils
      if (name === '~/utils/carSafety') return carSafety
      throw new Error(`Unexpected module ${name}`)
    },
    vue.ref,
    vue.computed,
    () => (path: string) => path,
    () => ({ push: (path: string) => pushed.push(path) }),
    () => ({ unit: vue.ref('distance'), set: () => {} })
  )
  return exports.default
}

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
const stub = vue.defineComponent({ setup: () => () => vue.h('span') })

// El id armado y no escrito: gitleaks lee un campo «key» con dígitos como una credencial.
const LISTING = `ml-MLU${'1'.repeat(9)}`
const FICHA = `/autos-usados-uruguay/${LISTING}`
const CAR = {
  key: LISTING,
  title: 'BYD Yuan Pro GS',
  year: 2025,
  km: 12000,
  price: 26900,
  currency: 'USD',
  priceUsd: 26900,
  priceConverted: false,
  currencyInferred: false,
  listedPrice: null,
  picture: 'https://http2.mlstatic.com/D_NQ_NP_1-O.webp',
  pictureCount: 6,
  flags: [],
  risks: [],
  opportunity: null,
  priceDrop: null,
  fuelEconomy: null,
  body: null,
  transmission: 'automatica',
  fuel: 'electrico',
  sourceName: 'Mercado Libre',
} as unknown as PublicCarListing

let mounted: { app: vue.App; root: HTMLElement } | null = null
afterEach(() => {
  mounted?.app.unmount()
  mounted?.root.remove()
  mounted = null
  pushed.length = 0
})

function mountCard(quickView: boolean) {
  const opened: number[] = []
  const app = vue.createApp({
    render: () => vue.h(loadCard(), { car: CAR, quickView, onQuickView: () => opened.push(1) }),
  })
  app.component('NuxtLink', nuxtLink)
  app.component('VIcon', stub)
  app.component('CarsCompareLink', stub)
  app.component('CarsStars', stub)
  app.config.warnHandler = () => {}
  const root = document.createElement('div')
  document.body.appendChild(root)
  app.mount(root)
  mounted = { app, root }
  const photo = root.querySelector('[data-testid="car-card-photo"]') as HTMLAnchorElement
  const click = (init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })
    photo.dispatchEvent(event)
    return event
  }
  return { root, photo, opened, click }
}

/** La tarjeta con los slots de /oportunidades-autos-usados-uruguay, o sin ellos como en las demás. */
async function renderDeal(slots: Record<string, () => vue.VNode>, row: boolean) {
  const { renderToString } = await import('vue/server-renderer')
  const car = { ...CAR, opportunity: { tier: 'strict', gap: 0.32, median: 8100, n: 24 } }
  const app = vue.createSSRApp({ render: () => vue.h(loadCard(), { car, row }, slots) })
  app.component('NuxtLink', nuxtLink)
  for (const name of ['VIcon', 'CarsCompareLink', 'CarsStars']) app.component(name, stub)
  app.config.warnHandler = () => {}
  return renderToString(app)
}

describe('la tarjeta de una oportunidad', () => {
  it('pone `lead` en el lugar de la etiqueta y `details` al pie, en fila', async () => {
    const html = await renderDeal(
      { lead: () => vue.h('b', '32 % menos'), details: () => vue.h('i', 'comparables') },
      true
    )
    expect(html).toContain('car-card--row')
    expect(html.indexOf('32 % menos')).toBeLessThan(html.indexOf('car-card__title'))
    expect(html.indexOf('comparables')).toBeGreaterThan(html.indexOf('car-card__source'))
    expect(html).not.toContain('car-badge--deal')
  })

  it('sin slots ni `row` es la tarjeta de siempre', async () => {
    const html = await renderDeal({}, false)
    expect(html).toContain('car-badge--deal')
    expect(html).not.toContain('car-card--row')
    expect(html).not.toContain('car-card__details')
  })
})

describe('la foto de la tarjeta de autos', () => {
  it('abre la vista rápida con un toque y no navega', () => {
    const view = mountCard(true)
    const event = view.click()
    expect(view.opened).toHaveLength(1)
    expect(event.defaultPrevented).toBe(true)
    expect(pushed).toEqual([])
    expect(view.photo.getAttribute('aria-haspopup')).toBe('dialog')
  })

  it('conserva el enlace a la ficha y lo respeta con Ctrl, Cmd, Shift o el botón del medio', () => {
    const view = mountCard(true)
    expect(view.photo.getAttribute('href')).toBe(FICHA)
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      const event = view.click(init)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(view.opened).toEqual([])
  })

  it('sin vista rápida (otras listas) sigue llevando a la ficha', () => {
    const view = mountCard(false)
    view.click()
    expect(view.opened).toEqual([])
    expect(pushed).toEqual([FICHA])
    expect(view.photo.hasAttribute('aria-haspopup')).toBe(false)
  })

  it('dice cuántas fotos tiene el aviso', () => {
    const view = mountCard(true)
    expect(view.root.querySelector('.car-card__count')?.textContent?.trim()).toBe('6')
  })
})
