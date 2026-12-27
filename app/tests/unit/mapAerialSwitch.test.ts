// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import leaflet from 'leaflet'
import * as vue from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as mapTiles from '../../utils/mapTiles'
import { compileComponent, evaluateComponent } from './helpers/sfc'

// «Mapa / Foto aérea» (terrenos, 26/12/2026), con Leaflet de verdad: qué capas pone y saca, y qué pasa
// cuando la foto no llega. Cómo se ve no se prueba acá.
const APP = join(__dirname, '..', '..')
const read = (file: string) => readFileSync(join(APP, file), 'utf8')
const source = compileComponent('components/map/AerialSwitch.vue', 'aerial-switch')

const PHOTO = 'ORTOFOTOS_2019'
const PLACES = 'localidades_no_oficiales'
const STREETS = 'ejes_viales_ide'

let app: vue.App | null = null
let map: leaflet.Map
let state: vue.Ref<string>

const Toggle = vue.defineComponent({
  props: { modelValue: { type: String, required: true } },
  emits: ['update:modelValue'],
  setup(_props, { slots, emit }) {
    vue.provide('choose', (value: string) => emit('update:modelValue', value))
    return () => vue.h('div', { role: 'group' }, slots.default?.())
  },
})
const Btn = vue.defineComponent({
  props: { value: { type: String, required: true } },
  setup(props, { slots }) {
    const choose = vue.inject<(value: string) => void>('choose')!
    return () => vue.h('button', { onClick: () => choose(props.value) }, slots.default?.())
  },
})

function mount(zoom: number, position = 'topleft') {
  const box = document.createElement('div')
  // jsdom no mide: sin tamaño Leaflet no pide casillas.
  Object.defineProperty(box, 'clientWidth', { value: 360 })
  Object.defineProperty(box, 'clientHeight', { value: 400 })
  document.body.appendChild(box)
  map = leaflet
    .map(box, { fadeAnimation: false, zoomAnimation: false })
    .setView([-34.59, -54.13], zoom)
  leaflet.tileLayer('https://calles.test/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map)
  const Switch = evaluateComponent(
    source,
    {
      useState: () => state,
      setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args),
      clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
      KeyboardEvent,
    },
    { '~/utils/mapTiles': mapTiles }
  )
  const place = vue.ref(position)
  app = vue.createApp({ render: () => vue.h(Switch, { leaflet, map, position: place.value }) })
  app.component('VBtnToggle', Toggle)
  app.component('VBtn', Btn)
  app.mount(document.createElement('div'))
  return { box, place }
}

const tiles = (name: string) =>
  [...document.querySelectorAll<HTMLImageElement>('img.leaflet-tile')].filter(tile =>
    tile.src.includes(name)
  )
const button = (text: string) =>
  [...document.querySelectorAll('button')].find(item => item.textContent === text)!
const note = () => document.querySelector('[role="status"]')!.textContent
async function choose(text: string) {
  await vue.nextTick()
  button(text).click()
  await vue.nextTick()
  await vue.nextTick()
}

beforeEach(() => {
  vi.useFakeTimers()
  state = vue.ref('map')
})
afterEach(() => {
  app?.unmount()
  app = null
  document.body.innerHTML = ''
  vi.useRealTimers()
})

describe('MapAerialSwitch', () => {
  it('arranca en el mapa y no le pide nada a IDEuy', async () => {
    mount(16)
    await vue.nextTick()
    expect(button('Mapa').getAttribute('aria-pressed')).toBe('true')
    expect(button('Foto aérea').getAttribute('aria-pressed')).toBe('false')
    expect(tiles('ide.uy')).toHaveLength(0)
    expect(note()).toBe('')
  })

  it('pone la foto con los nombres de las calles y deja el mapa debajo', async () => {
    mount(16)
    await choose('Foto aérea')
    expect(tiles(PHOTO).length).toBeGreaterThan(0)
    expect(tiles(STREETS).length).toBeGreaterThan(0)
    expect(tiles(PLACES)).toHaveLength(0)
    expect(tiles('calles.test').length).toBeGreaterThan(0)
    expect(tiles(PHOTO)[0]!.src).toMatch(/EPSG:3857:16\/\d+\/\d+\?format=image\/jpeg$/)
    // Sin credenciales: el servicio manda cookies con cada casilla.
    expect(tiles(PHOTO)[0]!.crossOrigin).toBe('anonymous')
    expect(note()).toBe('Foto de 2017 y 2018')
    const credit = document.querySelector('.leaflet-control-attribution')!
    expect(credit.textContent).toContain('IDEuy')
    expect(credit.textContent).toContain('Licencia de Datos Abiertos')
  })

  it('y al volver al mapa no queda nada de la foto', async () => {
    mount(16)
    await choose('Foto aérea')
    await choose('Mapa')
    expect(tiles('ide.uy')).toHaveLength(0)
    expect(document.querySelector('.leaflet-control-attribution')!.textContent).not.toContain(
      'IDEuy'
    )
    expect(map.getMaxZoom()).toBe(19)
  })

  it('más lejos nombra los parajes; muy lejos sigue el mapa y pide acercarse', async () => {
    mount(12)
    await choose('Foto aérea')
    expect(tiles(PLACES).length).toBeGreaterThan(0)
    expect(tiles(STREETS)).toHaveLength(0)
    map.setZoom(7)
    await vue.nextTick()
    expect(tiles('ide.uy')).toHaveLength(0)
    expect(tiles('calles.test').length).toBeGreaterThan(0)
    expect(note()).toBe('Acercá el mapa para ver la foto.')
    // Alejado no hay foto que esperar: no se toma por una falla.
    vi.advanceTimersByTime(60_000)
    await vue.nextTick()
    expect(state.value).toBe('photo')
  })

  it('fuera de la grilla nacional no pide la foto', async () => {
    mount(16)
    map.setView([-34.6, -58.6], 14)
    await choose('Foto aérea')
    expect(tiles('ide.uy')).toHaveLength(0)
  })

  it('si no llega ninguna casilla vuelve al mapa y lo dice; se puede probar de nuevo', async () => {
    mount(16)
    await choose('Foto aérea')
    for (const tile of tiles(PHOTO)) tile.dispatchEvent(new Event('error'))
    await vue.nextTick()
    await vue.nextTick()
    expect(state.value).toBe('map')
    expect(tiles('ide.uy')).toHaveLength(0)
    expect(note()).toBe('La foto aérea no carga. Te mostramos el mapa de calles.')
    await choose('Foto aérea')
    expect(tiles(PHOTO).length).toBeGreaterThan(0)
    expect(note()).toBe('Foto de 2017 y 2018')
  })

  it('también si el servicio no contesta nunca', async () => {
    mount(16)
    await choose('Foto aérea')
    vi.advanceTimersByTime(16_000)
    await vue.nextTick()
    expect(state.value).toBe('map')
    expect(note()).toContain('no carga')
  })

  it('una casilla que falta no saca la foto', async () => {
    mount(16)
    await choose('Foto aérea')
    const [first, ...rest] = tiles(PHOTO)
    first!.dispatchEvent(new Event('error'))
    for (const tile of rest) tile.dispatchEvent(new Event('load'))
    vi.advanceTimersByTime(60_000)
    await vue.nextTick()
    expect(state.value).toBe('photo')
  })

  it('va en la esquina del zoom, debajo o arriba de él, y lo sigue', async () => {
    const { box, place } = mount(16)
    await vue.nextTick()
    const corner = (name: string) => [...box.querySelector(`.leaflet-${name}`)!.children]
    expect(corner('top.leaflet-left').map(item => item.classList[0])).toEqual([
      'leaflet-control-zoom',
      'map-aerial',
    ])
    map.zoomControl.setPosition('topright')
    place.value = 'topright'
    await vue.nextTick()
    expect(corner('top.leaflet-right').at(-1)!.classList[0]).toBe('map-aerial')
    expect(button('Foto aérea')).toBeTruthy()
  })

  it('tocarlo no cuenta como mover el mapa; Esc sí llega a la página', async () => {
    const { box } = mount(16)
    await vue.nextTick()
    const heard: string[] = []
    for (const type of ['pointerdown', 'keydown'])
      box.addEventListener(type, event => heard.push((event as KeyboardEvent).key ?? type))
    const target = button('Foto aérea')
    target.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(heard).toEqual(['Escape'])
  })

  it('el mapa se puede destruir antes que él', async () => {
    mount(16)
    await choose('Foto aérea')
    map.remove()
    vi.advanceTimersByTime(60_000)
    expect(() => app!.unmount()).not.toThrow()
    app = null
    expect(state.value).toBe('photo')
  })
})

describe('LocationsMap', () => {
  const component = read('components/map/LocationsMap.vue')

  it('sólo ofrece la foto donde la página la pide', () => {
    expect(component).toMatch(/\n {2}aerial: false,\n/)
    expect(component).toMatch(/<MapAerialSwitch\s+v-if="aerial && drawn"/)
  })
})
