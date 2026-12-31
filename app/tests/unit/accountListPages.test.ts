// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { useEquiparLista } from '../../composables/useEquiparLista'
import { usePropertySaleFavorites } from '../../composables/usePropertySaleFavorites'

// The account writes `localStorage` while no page listens (services/accountListSync.ts). A page that kept
// its old copy would write it back, and the account would read what is missing as taken out.
const SALES = 'cu_property_sale_favorites'
const HOME = 'cu_equipar_lista'
const [A, B, C] = ['infocasas-1', 'infocasas-2', 'infocasas-3']
const line = (listingId: string) => ({
  listingId,
  category: 'heladera',
  categoryLabel: 'Heladera',
  variantLabel: '',
  tier: 'S',
  rank: 1,
  title: listingId,
  priceUyu: 100,
  price: 100,
  currency: 'UYU',
  condition: 'new',
  sellerName: '',
  source: 'mercadolibre',
  url: 'https://ejemplo.uy/x',
  image: null,
  addedAt: '2026-12-31',
})
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? '[]')

/** Opens a page that uses the list, as Nuxt does: the state outlives the page. */
function open<T>(composable: () => T): { list: T; leave: () => void } {
  let list!: T
  const app = Vue.createApp({
    setup() {
      list = composable()
      return () => null
    },
  })
  app.mount(document.createElement('div'))
  return { list, leave: () => app.unmount() }
}

beforeEach(() => {
  const state = new Map<string, Vue.Ref<unknown>>()
  vi.stubGlobal('useState', (key: string, init: () => unknown) => {
    if (!state.has(key)) state.set(key, Vue.ref(init()))
    return state.get(key)
  })
  for (const name of ['ref', 'onMounted', 'onBeforeUnmount'] as const)
    vi.stubGlobal(name, Vue[name])
  localStorage.clear()
})
afterEach(() => vi.unstubAllGlobals())

describe('a page that comes back to a list the account changed', () => {
  it('shows and keeps the homes for sale of the account', () => {
    open(usePropertySaleFavorites).leave()
    localStorage.setItem(SALES, JSON.stringify([A, B]))
    const { list, leave } = open(usePropertySaleFavorites)
    expect(list.keys.value).toEqual([A, B])
    list.toggle(C)
    expect(stored(SALES)).toEqual([A, B, C])
    leave()
  })

  it('shows and keeps the list for the home, also when a removal is undone', () => {
    open(useEquiparLista).leave()
    localStorage.setItem(HOME, JSON.stringify([line('a'), line('b')]))
    const { list, leave } = open(useEquiparLista)
    const before = [...list.lines.value]
    list.remove('a')
    localStorage.setItem(HOME, JSON.stringify([line('b'), line('c')]))
    list.replace(before)
    expect(stored(HOME).map((one: any) => one.listingId)).toEqual(['a', 'b', 'c'])
    list.clear()
    expect(stored(HOME)).toEqual([])
    leave()
  })

  it('keeps on the screen what the browser could not store', () => {
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    const cards = [open(usePropertySaleFavorites), open(usePropertySaleFavorites)]
    cards[0]!.list.toggle(A)
    cards[1]!.list.toggle(B)
    // The notice belongs to the card that was touched, and closing it changes nothing else.
    expect(cards.map(({ list }) => list.notStored.value)).toEqual([true, true])
    for (const { list } of cards) list.notStored.value = false
    const third = open(usePropertySaleFavorites)
    expect(third.list.keys.value).toEqual([A, B])
    expect(third.list.notStored.value).toBe(false)
    const home = [open(useEquiparLista), open(useEquiparLista)]
    home[0]!.list.add(line('a'))
    home[1]!.list.add(line('b'))
    expect(open(useEquiparLista).list.lines.value.map(one => one.listingId)).toEqual(['a', 'b'])
    full.mockRestore()
  })
})
