// @vitest-environment jsdom
import * as carSaleSpeed from '../../utils/carSaleSpeed'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as advertFacts from '../../utils/advertFacts'
import * as carsUtils from '../../utils/cars'
import * as carElectric from '../../utils/carElectric'
import * as carOwnershipUtils from '../../utils/carOwnership'
import * as carSafety from '../../utils/carSafety'
import * as carParts from '../../utils/carParts'
import * as carReviews from '../../utils/carReviews'
import type { PublicCarListing } from '../../utils/carsPublic'

// La foto de la tarjeta de autos abre la vista rápida (comp aprobado el 2026-12-02) con la foto
// común de los catálogos (components/directory/CardPhoto.vue, su comportamiento en
// directoryCardPhoto.test.ts). Acá: que la tarjeta se la pase bien, y los slots de oportunidades.

const APP = join(__dirname, '..', '..')
const filename = join(APP, 'components/cars/ListingCard.vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })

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
    'useCarEconomyUnit',
    outputText
  )(
    exports,
    (name: string) => {
      if (name === 'vue') return vue
      if (name === '~/utils/cars') return carsUtils
      if (name === '~/utils/carOwnership') return carOwnershipUtils
      if (name === '~/utils/carElectric') return carElectric
      if (name === '~/utils/carSafety') return carSafety
      if (name === '~/utils/carSaleSpeed') return carSaleSpeed
      if (name === '~/utils/advertFacts') return advertFacts
      if (name === '~/utils/carParts') return carParts
      if (name === '~/utils/carReviews') return carReviews
      throw new Error(`Unexpected module ${name}`)
    },
    vue.ref,
    vue.computed,
    () => (path: string) => path,
    () => ({ unit: vue.ref('distance'), set: () => {} })
  )
  return exports.default
}

const nuxtLink = vue.defineComponent({
  props: { to: { type: String, required: true } },
  setup:
    (props, { slots }) =>
    () =>
      vue.h('a', { href: props.to }, slots.default?.()),
})
/** La foto común: un enlace con lo que la tarjeta le pasó, y su evento al tocarla. */
const cardPhoto = vue.defineComponent({
  props: { to: String, href: String, title: String, quickView: Boolean },
  emits: ['quick-view'],
  setup:
    (props, { slots, emit }) =>
    () =>
      vue.h(
        'a',
        {
          href: props.to ?? props.href,
          'data-title': props.title,
          'data-quick': String(props.quickView),
          onClick: () => emit('quick-view'),
        },
        slots.default?.()
      ),
})
/** El enlace del título (components/directory/QuickLink.vue): lo mismo, sin la etiqueta. */
const quickLink = vue.defineComponent({
  props: { to: String, href: String, quickView: Boolean },
  emits: ['quick-view'],
  setup:
    (props, { slots, emit }) =>
    () =>
      vue.h(
        'a',
        {
          href: props.to ?? props.href,
          'data-quick': String(props.quickView),
          onClick: () => emit('quick-view'),
        },
        slots.default?.()
      ),
})
const stub = vue.defineComponent({ setup: () => () => vue.h('span') })
/** Los datos cortos (components/directory/CardFacts.vue): cada uno en su elemento. */
const cardFacts = vue.defineComponent({
  props: { facts: { type: Array as vue.PropType<string[]>, required: true } },
  setup: props => () =>
    vue.h(
      'ul',
      props.facts.map(fact => vue.h('li', fact))
    ),
})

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
})

function mountCard(quickView: boolean, car: PublicCarListing = CAR) {
  const opened: number[] = []
  const app = vue.createApp({
    render: () => vue.h(loadCard(), { car, quickView, onQuickView: () => opened.push(1) }),
  })
  app.component('NuxtLink', nuxtLink)
  app.component('DirectoryCardPhoto', cardPhoto)
  app.component('DirectoryQuickLink', quickLink)
  app.component('DirectoryCardFacts', cardFacts)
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
  app.component('DirectoryCardPhoto', cardPhoto)
  app.component('DirectoryQuickLink', quickLink)
  app.component('DirectoryCardFacts', cardFacts)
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
  it('es la foto común, con la ficha, el título y la vista rápida', () => {
    const view = mountCard(true)
    expect(view.photo.getAttribute('href')).toBe(FICHA)
    expect(view.photo.dataset.title).toBe(CAR.title)
    expect(view.photo.dataset.quick).toBe('true')
    view.click()
    expect(view.opened).toHaveLength(1)
  })

  it('sin vista rápida (otras listas) se la pide apagada', () => {
    expect(mountCard(false).photo.dataset.quick).toBe('false')
  })

  // 9/12/2026: el título cubre la tarjeta y también abre la vista rápida; la ficha se abre desde ahí.
  it('el título también abre la vista rápida y conserva el enlace a la ficha', () => {
    const view = mountCard(true)
    const title = view.root.querySelector('[data-testid="car-card-title"]') as HTMLAnchorElement
    expect(title.getAttribute('href')).toBe(FICHA)
    expect(title.dataset.quick).toBe('true')
    title.click()
    expect(view.opened).toHaveLength(1)
  })

  it('dice cuántas fotos tiene el aviso', () => {
    const view = mountCard(true)
    expect(view.root.querySelector('.car-card__count')?.textContent?.trim()).toBe('6')
  })
})

async function render(car: PublicCarListing): Promise<string> {
  const { renderToString } = await import('vue/server-renderer')
  const app = vue.createSSRApp({ render: () => vue.h(loadCard(), { car }) })
  app.component('NuxtLink', nuxtLink)
  app.component('DirectoryCardPhoto', cardPhoto)
  app.component('DirectoryQuickLink', quickLink)
  app.component('DirectoryCardFacts', cardFacts)
  for (const name of ['VIcon', 'CarsCompareLink', 'CarsStars']) app.component(name, stub)
  app.config.warnHandler = () => {}
  return renderToString(app)
}

describe('repuestos en la tarjeta', () => {
  const grade = (ease: string | null, cost: string | null) =>
    ({
      ease,
      cost,
      easeRank: 0.9,
      costIndex: 1,
      hitUyu: null,
      readAt: '',
    }) as PublicCarListing['parts']

  it('dice qué tan fáciles y caros son, con su etiqueta', async () => {
    const html = await render({ ...CAR, parts: grade('facil', 'economico') })
    const root = document.createElement('div')
    root.innerHTML = html
    const line = root.querySelector('[data-testid="car-parts-line"]')
    expect(line?.querySelector('.car-card__kml-label')?.textContent).toBe('Repuestos')
    expect(line?.querySelector('.car-card__kml-value')?.textContent).toBe('fáciles · económicos')
    expect(line?.querySelector('.car-card__parts--hard')).toBeNull()
  })

  it('difícil va en tinta ámbar, nunca en rojo', async () => {
    const html = await render({ ...CAR, parts: grade('dificil', 'caro') })
    expect(html).toContain('car-card__parts--hard')
    expect(html).not.toContain('text-error')
  })

  it('sin calificación no hay línea', async () => {
    expect(await render({ ...CAR, parts: null })).not.toContain('car-parts-line')
  })
})

describe('el puntaje de dueños en la tarjeta', () => {
  it('dice la nota con su decimal; sin puntaje no hay línea', async () => {
    const root = document.createElement('div')
    root.innerHTML = await render({ ...CAR, review: { score: 4, people: 14 } })
    expect(
      root.querySelector('[data-testid="car-review-line"] .car-card__kml-value')?.textContent
    ).toBe('4,0 de 5')
    expect(await render({ ...CAR, review: null })).not.toContain('car-review-line')
  })
})

describe('0 km en la tarjeta', () => {
  // Dueño, 24/12/2026: en la tarjeta satura; la comparación va en la vista rápida y en la ficha.
  it('la comparación con un 0 km no va en la tarjeta', () => {
    const newPrice = {
      priceUsd: 34_000,
      basis: 'model',
      year: CAR.year,
      adverts: 9,
      sellers: 4,
      gap: 0.21,
      gapUsd: 7_140,
    }
    const { root } = mountCard(true, { ...CAR, newPrice } as never)
    expect(root.textContent).not.toContain('que 0 km')
  })

  it('un 0 km lo dice en su etiqueta y lleva a su ficha, como un usado', () => {
    const { root, photo } = mountCard(true, {
      ...CAR,
      condition: 'new',
      km: 0,
      official: true,
      priceFrom: true,
    } as never)
    expect(root.querySelector('[data-testid="car-new-badge"]')!.textContent).toContain('0 km')
    expect(photo.getAttribute('href')).toBe(`/autos-usados-uruguay/${CAR.key}`)
    expect(root.querySelector('.cu-listing-card__price')!.textContent).toContain('Desde')
  })

  it('un 0 km de la web de una marca dice de quién es y no inventa el año', () => {
    const web = {
      ...CAR,
      condition: 'new',
      km: 0,
      official: true,
      year: 2026,
      source: 'marca',
      sourceName: 'Sitio oficial de la marca',
      dealerName: 'Kia Uruguay',
    }
    const text = (yearInferred: boolean) =>
      mountCard(true, { ...web, yearInferred } as never).root.textContent!
    expect(text(true)).toContain('Kia Uruguay')
    expect(text(true)).toContain('sitio oficial')
    expect(text(true)).not.toContain('2026')
    expect(text(false)).toContain('2026')
  })
})
