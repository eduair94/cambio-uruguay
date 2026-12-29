// @vitest-environment jsdom
// «Avisarme si se vende» en la vista rápida de un aviso de Facebook (docs/app/RENTAL_ALERTS.md,
// tipo `listing-watch`): el botón, lo que le entrega al diálogo de alertas y dónde se cablea. El
// botón se monta con Vuetify de verdad; el cableado entre archivos se lee del código, porque ahí es
// donde un renombre silencioso apaga el botón sin que ningún test de lógica se entere.
import { globSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import * as vue from 'vue'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as listingWatch from '../../utils/listingWatch'
import {
  LISTING_WATCH_FEEDS,
  buildListingWatchFilters,
  isListingWatchFeed,
  listingWatchChips,
  normalizeListingWatchFilters,
} from '../../utils/listingWatch'
import { RENTAL_ALERT_KINDS } from '../../utils/rentalAlerts'
import {
  RENTAL_ALERT_KIND_FOLLOW,
  RENTAL_ALERT_KIND_TITLE,
  rentalAlertMessages,
} from '../../utils/rentalAlertMessages'
import { TECNOLOGIA_CATEGORIES } from '../../utils/tecnologia'

const require = createRequire(import.meta.url)
const { createVuetify, components } = require('vuetify/dist/vuetify.js')

const APP = resolve(__dirname, '../..')
const read = (path: string) => readFileSync(resolve(APP, path), 'utf8')

const ITEM = '123456789012345'
const PHOTO = 'https://fotos.cambio-uruguay.com/fb/123456789012345/0123456789abcdef.jpg'

describe('what the quick view hands to the alert dialog', () => {
  it('knows the directories of Marketplace and nothing else', () => {
    expect(Object.keys(LISTING_WATCH_FEEDS).sort()).toEqual([
      'autos',
      'bicicletas',
      'casas-contenedor',
      'computadoras',
      'contenedores',
      'cortadoras',
      'equipar',
      'monopatines',
      'motos',
      'tecnologia-consola',
      'tecnologia-cuatriciclo',
      'tecnologia-ereader',
      'tecnologia-monitor',
      'tecnologia-proyector',
      'tecnologia-smartwatch',
      'tecnologia-tablet',
    ])
    expect(isListingWatchFeed('autos')).toBe(true)
    for (const other of ['alquileres', 'ventas', 'movilidad', '', null, undefined, 'toString'])
      expect(isListingWatchFeed(other)).toBe(false)
  })

  it('keeps the price as whole digits and the photo only when it is https', () => {
    expect(
      buildListingWatchFilters({
        item: ITEM,
        feed: 'autos',
        title: 'Toyota Corolla 2015',
        price: { amount: 9500.4, currency: 'USD' },
        picture: PHOTO,
      })
    ).toEqual({
      item: ITEM,
      feed: 'autos',
      title: 'Toyota Corolla 2015',
      amount: '9500',
      currency: 'USD',
      picture: PHOTO,
    })
    const bare = buildListingWatchFilters({
      item: ITEM,
      feed: 'motos',
      title: 'Yamaha',
      price: null,
      picture: 'http://example.com/a.jpg',
    })
    expect(bare).toMatchObject({ amount: '', currency: '', picture: '' })
    // A price in another currency, or one that is not a positive number, is not stored.
    for (const price of [
      { amount: 100, currency: 'EUR' },
      { amount: 0, currency: 'UYU' },
      { amount: Number.NaN, currency: 'UYU' },
      { amount: -5, currency: 'USD' },
      { amount: 1e13, currency: 'USD' },
    ])
      expect(
        buildListingWatchFilters({ item: ITEM, feed: 'autos', title: 't', price })
      ).toMatchObject({ amount: '', currency: '' })
  })

  it('always builds something the server accepts', () => {
    const inputs = [
      { title: 'a'.repeat(300), picture: PHOTO + '?x=' + 'y'.repeat(2000) },
      { title: 'Silla "gamer" <nueva>', picture: "https://a.b/c d'e.jpg" },
      { title: '', picture: undefined },
      { title: 'Heladera 🧊'.repeat(40), picture: 'javascript:alert(1)' },
    ]
    for (const extra of inputs) {
      const filters = buildListingWatchFilters({
        item: ITEM,
        feed: 'equipar',
        price: { amount: 12000, currency: 'UYU' },
        ...extra,
      })
      expect(() => normalizeListingWatchFilters(filters)).not.toThrow()
    }
  })

  it('summarises a followed advert as title, price and directory', () => {
    const filters = { title: 'Toyota Corolla', amount: '9500', currency: 'USD', feed: 'autos' }
    expect(listingWatchChips(filters, 'es', 'Autos usados')).toEqual([
      'Toyota Corolla',
      'USD 9.500',
      'Autos usados',
    ])
    expect(listingWatchChips(filters, 'en', 'Used cars')[1]).toBe('USD 9,500')
    // Without a price or a title only what is known is said.
    expect(
      listingWatchChips({ title: '', amount: '', currency: '' }, 'es', 'Motos usadas')
    ).toEqual(['Motos usadas'])
  })
})

describe('the button', () => {
  const filename = resolve(APP, 'components/directory/WatchSaleButton.vue')
  const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
  const script = compileScript(descriptor, {
    id: 'watch-sale-button',
    inlineTemplate: true,
  }).content

  function load(begin = vi.fn().mockResolvedValue(undefined)) {
    const { outputText } = ts.transpileModule(script, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    })
    const context: Record<string, unknown> = {
      ...vue,
      exports: {} as any,
      require: (name: string) => {
        // Los componentes de Vuetify salen del build de Vuetify, como en guestRateAlertForm.test.ts.
        if (name === 'vue')
          return {
            ...vue,
            resolveComponent: (n: string) => components[n] ?? vue.resolveComponent(n),
          }
        if (name === '~/utils/listingWatch') return listingWatch
        throw new Error(`Unexpected import: ${name}`)
      },
      useI18n: (options: { messages: Record<string, Record<string, string>> }) => ({
        t: (key: string) => options.messages.es![key] ?? key,
      }),
      useRentalAlerts: () => ({ begin }),
      Boolean,
      Object,
      globalThis,
    }
    runInNewContext(outputText, context)
    return { component: (context.exports as any).default, begin }
  }

  function stubBrowser() {
    const g = globalThis as any
    g.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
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

  function mount(component: any, props: Record<string, unknown>) {
    stubBrowser()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = vue.createApp({
      render: () => vue.h(components.VApp, null, () => vue.h(component, props)),
    })
    app.use(createVuetify())
    app.mount(host)
    return host
  }

  const flush = async (ms = 0) => {
    await new Promise(resolveTimer => setTimeout(resolveTimer, ms))
    await vue.nextTick()
  }
  const button = (host: HTMLElement) =>
    host.querySelector<HTMLElement>('[data-testid="watch-sale"]')
  const props = {
    item: ITEM,
    feed: 'autos',
    title: 'Toyota Corolla 2015',
    price: { amount: 9500, currency: 'USD' },
    picture: PHOTO,
  }

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('starts a listing-watch alert with what the quick view shows', async () => {
    const { component, begin } = load()
    const host = mount(component, props)
    await flush()
    const trigger = button(host)!
    expect(trigger.textContent).toContain('Avisarme si se vende')
    expect(trigger.querySelector('.mdi-bell-outline')).not.toBeNull()
    trigger.click()
    await flush()
    expect(begin).toHaveBeenCalledTimes(1)
    expect(begin).toHaveBeenCalledWith('listing-watch', {
      item: ITEM,
      feed: 'autos',
      title: 'Toyota Corolla 2015',
      amount: '9500',
      currency: 'USD',
      picture: PHOTO,
    })
    // The id is a string of digits: the job that re-reads watched adverts matches strings.
    expect(typeof begin.mock.calls[0]![1].item).toBe('string')
  })

  it('leaves out a price and a photo it cannot vouch for', async () => {
    const { component, begin } = load()
    const host = mount(component, { ...props, price: null, picture: undefined })
    await flush()
    button(host)!.click()
    await flush()
    expect(begin.mock.calls[0]![1]).toMatchObject({ amount: '', currency: '', picture: '' })
  })

  it.each([
    ['an advert with no Facebook id', { item: null }],
    ['a directory that passes no feed', { feed: null }],
    ['a directory the watch does not know', { feed: 'alquileres' }],
    ['an advert Facebook already shows as gone', { unavailable: true }],
  ])('is not there for %s', async (_name, change) => {
    const { component, begin } = load()
    const host = mount(component, { ...props, ...change })
    await flush()
    expect(button(host)).toBeNull()
    expect(begin).not.toHaveBeenCalled()
  })

  describe('following an advert also saves it', () => {
    it('asks to save on the tap, before the dialog and even if the dialog cannot open', async () => {
      const order: string[] = []
      const begin = vi.fn().mockImplementation(async () => {
        order.push('begin')
        throw new Error('rules did not load')
      })
      const { component } = load(begin)
      const host = mount(component, { ...props, onSave: () => order.push('save') })
      await flush()
      button(host)!.click()
      await flush()
      // The login redirect unloads the quick view: saving after the alert exists would be too late.
      expect(order).toEqual(['save', 'begin'])
    })

    it('does not save again, and so never unsaves, what is already saved', async () => {
      const onSave = vi.fn()
      const { component, begin } = load()
      const host = mount(component, { ...props, saved: true, onSave })
      await flush()
      button(host)!.click()
      await flush()
      expect(onSave).not.toHaveBeenCalled()
      expect(begin).toHaveBeenCalledTimes(1)
    })

    it('saves nothing where there is no button', async () => {
      const onSave = vi.fn()
      const { component } = load()
      const host = mount(component, { ...props, unavailable: true, onSave })
      await flush()
      expect(button(host)).toBeNull()
      expect(onSave).not.toHaveBeenCalled()
    })
  })

  it('says so when the dialog could not be prepared', async () => {
    const { component } = load(vi.fn().mockRejectedValue(new Error('rules did not load')))
    const host = mount(component, props)
    await flush()
    button(host)!.click()
    await flush(50)
    expect(document.body.textContent).toContain('No pudimos preparar el aviso')
  })
})

describe('wiring', () => {
  it('every directory names its quick view like the watch knows it', () => {
    // `useDirectoryReview({ feed })` names the quick view, and ReviewQuickView hands that name to the
    // button: a directory that renames it would lose «Avisarme si se vende» without any error.
    const owners: Record<string, { file: string; pattern: RegExp }> = {
      autos: { file: 'components/cars/Directory.vue', pattern: /const feedId = .* : 'autos'\n/ },
      motos: { file: 'components/motos/Directory.vue', pattern: /feed: 'motos'/ },
      computadoras: { file: 'composables/useComputerReview.ts', pattern: /feed: 'computadoras'/ },
      cortadoras: { file: 'components/cortacesped/Directory.vue', pattern: /feed: 'cortadoras'/ },
      'casas-contenedor': {
        file: 'components/contenedores/Directory.vue',
        pattern: /casas: 'casas-contenedor'[\s\S]*feed: FEEDS\[/,
      },
      contenedores: {
        file: 'components/contenedores/Directory.vue',
        pattern: /contenedores: 'contenedores'[\s\S]*feed: FEEDS\[/,
      },
      equipar: {
        file: 'components/equipar/Directorio.vue',
        pattern: /const reviewFeed =[\s\S]*'equipar'[\s\S]*const reviewIcon/,
      },
      monopatines: {
        file: 'components/equipar/Directorio.vue',
        pattern: /const reviewFeed =[\s\S]*'monopatines'[\s\S]*const reviewIcon/,
      },
      bicicletas: {
        file: 'components/equipar/Directorio.vue',
        pattern: /const reviewFeed =[\s\S]*'bicicletas'[\s\S]*const reviewIcon/,
      },
    }
    for (const category of TECNOLOGIA_CATEGORIES)
      owners[`tecnologia-${category}`] = {
        file: 'components/tecnologia/Directory.vue',
        pattern: /feed: `tecnologia-\$\{props\.query\.categoria\}`/,
      }
    expect(Object.keys(owners).sort()).toEqual(Object.keys(LISTING_WATCH_FEEDS).sort())
    for (const [feed, { file, pattern }] of Object.entries(owners))
      expect(read(file), feed).toMatch(pattern)
  })

  it('the shell renders the button for the open advert and the review wrapper names its feed', () => {
    const shell = read('components/directory/QuickView.vue')
    expect(shell).toMatch(/<DirectoryWatchSaleButton[\s\S]*?:item="facebookId"/)
    expect(shell).toMatch(/:feed="watchFeed"/)
    expect(shell).toMatch(/:unavailable="facebook\?\.status === 'gone'"/)
    // Following also saves: the shell hands over whether it is saved and runs its own Guardar path.
    expect(shell).toMatch(
      /<DirectoryWatchSaleButton[\s\S]*?:saved="saved"\s+@save="emit\('save', false\)"/
    )
    // Nothing to wait for in an advert that is no longer on offer.
    expect(read('components/directory/ReviewQuickView.vue')).toContain(
      ':watch-feed="closed ? null : review.feed"'
    )
  })

  it('the review dialogs mount the alert dialog once, and motos keeps its own', () => {
    expect(read('components/directory/ReviewDialogs.vue')).toContain(
      '<RentalAlertDialogHost v-if="alertHost" />'
    )
    const motos = read('components/motos/Directory.vue')
    expect(motos).toContain(':alert-host="false"')
    expect(motos.match(/<RentalAlertDialogHost\s*\/>/g)).toHaveLength(1)
  })

  it('no file mounts the alert dialog twice, nor an alert button without a dialog', () => {
    for (const file of [
      ...globSync('components/**/*.vue', { cwd: APP }),
      ...globSync('pages/**/*.vue', { cwd: APP }),
    ]) {
      const source = read(file)
      const own = source.match(/<RentalAlertDialogHost\b/g)?.length ?? 0
      const shared =
        /<DirectoryReviewDialogs\b/.test(source) && !source.includes(':alert-host="false"')
      if (/ReviewDialogs\.vue$/.test(file)) continue
      expect(own + Number(shared), `${file} mounts it twice`).toBeLessThan(2)
      if (source.includes('<DirectorySearchAlert'))
        expect(own + Number(shared), `${file} never mounts it`).toBe(1)
    }
  })

  it('every kind of alert has its icon, its label and its texts', () => {
    const panel = read('components/rentals/RentalAlertPanel.vue')
    const summary = read('components/rentals/RentalAlertSummary.vue')
    for (const kind of RENTAL_ALERT_KINDS) {
      expect(panel, `${kind} icon`).toContain(`'${kind}':`)
      expect(summary, `${kind} label`).toContain(`'${kind}':`)
      expect(RENTAL_ALERT_KIND_FOLLOW, kind).toHaveProperty([kind])
      expect(RENTAL_ALERT_KIND_TITLE, kind).toHaveProperty([kind])
    }
    expect(panel).toContain("'listing-watch': 'mdi-bell-ring-outline'")
  })

  it('names every directory and every notice in the three languages', () => {
    for (const locale of ['es', 'en', 'pt'] as const) {
      const messages = rentalAlertMessages[locale] as Record<string, string>
      const keys = [
        ...Object.keys(LISTING_WATCH_FEEDS).map(feed => `watchFeed-${feed}`),
        'followListing',
        'watchAlert',
        'followedListing',
        'onlyWatch',
        'createdWatch',
        'alreadyWatching',
        'limitReachedWatch',
        'watchCountOf',
        'activeByWatch',
      ]
      for (const key of keys) expect(messages[key], `${locale} ${key}`).toBeTruthy()
    }
  })
})
