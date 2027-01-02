// @vitest-environment jsdom
import * as vue from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as carsUtils from '../../utils/cars'
import * as computerUtils from '../../utils/computadoras'
import * as multiFilterUtils from '../../utils/multiFilter'
import {
  COMPUTER_EMPTY_FACETS,
  computerNormalizeQuery,
  type ComputerFacets,
  type ComputerQuery,
} from '../../utils/computadoras'
import { useLiveFilters } from '../../composables/useLiveFilters'
import { usePcGames } from '../../composables/usePcGames'
import { compileComponent, evaluateComponent } from './helpers/sfc'

// El panel de filtros de /computadoras-usadas-uruguay con selección múltiple. La consulta guarda
// cada filtro de lista como texto con comas (lo que va en la URL) y el panel lo edita como lista:
// acá se prueba ese ida y vuelta con el componente compilado de verdad, que es donde vive lo que
// ningún test de `utils/` ve: «piezas» y «todos» reemplazan la selección, cambiar la marca vacía la
// línea, y la placa exacta de un enlace se conserva hasta que se elige un modelo.

const source = compileComponent('components/computadoras/Filters.vue', 'pc-filters')

/** Los controles montados, por etiqueta: el test escribe en uno como lo haría el lector. */
const setters = new Map<string, (value: unknown) => void>()
const values = new Map<string, unknown>()

/** Un control de Vuetify reducido a su etiqueta y su v-model. */
const field = vue.defineComponent({
  props: { label: { type: String, default: '' }, modelValue: { default: null } },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    setters.set(props.label, value => emit('update:modelValue', value))
    vue.onUnmounted(() => {
      setters.delete(props.label)
      values.delete(props.label)
    })
    return () => {
      values.set(props.label, props.modelValue)
      return vue.h('div', { 'data-field': props.label })
    }
  },
})

const panel = vue.defineComponent({
  emits: ['apply', 'clear', 'update:open'],
  setup:
    (_, { slots, emit }) =>
    () =>
      vue.h('form', [
        slots.default?.(),
        vue.h('button', { type: 'button', 'data-testid': 'apply', onClick: () => emit('apply') }),
      ]),
})

const collapsible = vue.defineComponent({
  setup:
    (_, { slots }) =>
    () =>
      vue.h('section', [slots.title?.(), slots.default?.()]),
})

/** El componente compilado de verdad; Vuetify y el panel van como stubs mínimos. */
const loadFilters = () =>
  evaluateComponent(
    source,
    { useLiveFilters, usePcGames, useClosed: () => null },
    {
      '~/utils/computadoras': computerUtils,
      '~/utils/cars': carsUtils,
      '~/utils/multiFilter': multiFilterUtils,
    }
  )

const FACETS: ComputerFacets = {
  ...COMPUTER_EMPTY_FACETS,
  brands: [
    { value: 'HP', label: 'HP', count: 30 },
    { value: 'Lenovo', label: 'Lenovo', count: 40 },
  ],
  lines: [{ value: 'thinkpad', label: 'ThinkPad', count: 12 }],
  cpuFamilies: [{ value: 'core-i5', label: 'Core i5', count: 50 }],
  gpuModels: [
    { value: 'rtx-4060', label: 'RTX 4060', count: 9 },
    { value: 'rtx-5050', label: 'RTX 5050', count: 3 },
  ],
}

const q = (raw: Record<string, unknown> = {}): ComputerQuery => computerNormalizeQuery(raw)

let mounted: { app: vue.App; root: HTMLElement } | null = null
afterEach(() => {
  mounted?.app.unmount()
  mounted?.root.remove()
  mounted = null
  setters.clear()
  values.clear()
})

function mountFilters(initial: ComputerQuery) {
  const Filters = loadFilters()
  const query = vue.shallowRef(initial)
  const applied: ComputerQuery[] = []
  const app = vue.createApp({
    render: () =>
      vue.h(Filters, {
        query: query.value,
        facets: FACETS,
        onApply: (next: ComputerQuery) => applied.push(next),
      }),
  })
  app.component('DirectoryFilterPanel', panel)
  app.component('CollapsibleSection', collapsible)
  for (const name of ['DirectoryManySelect', 'VSelect', 'VTextField', 'VCheckbox'])
    app.component(name, field)
  app.config.warnHandler = () => {}
  const root = document.createElement('div')
  document.body.appendChild(root)
  app.mount(root)
  mounted = { app, root }
  return {
    query,
    has: (label: string) => root.querySelector(`[data-field="${label}"]`) !== null,
    value: (label: string) => values.get(label),
    async set(label: string, value: unknown) {
      const setter = setters.get(label)
      if (!setter) throw new Error(`No hay control «${label}»`)
      setter(value)
      await vue.nextTick()
      await vue.nextTick()
    },
    async apply() {
      ;(root.querySelector('[data-testid="apply"]') as HTMLButtonElement).click()
      await vue.nextTick()
      return applied.at(-1)!
    },
  }
}

describe('components/computadoras/Filters: selección múltiple', () => {
  it('lo que trae la URL llega a cada control como lista', () => {
    const panelOf = mountFilters(
      q({ tipo: 'notebook,desktop', marcaEquipo: 'Lenovo,HP', gpu: 'rtx-5050', estado: 'good' })
    )
    expect(panelOf.value('Qué buscás')).toEqual(['notebook', 'desktop'])
    expect(panelOf.value('Marca del equipo')).toEqual(['HP', 'Lenovo'])
    expect(panelOf.value('Placa de video')).toEqual(['rtx-5050'])
    expect(panelOf.value('Estado declarado')).toEqual(['good'])
    // Sin nada elegido la lista está vacía: el campo muestra su «cualquiera».
    expect(panelOf.value('Departamento')).toEqual([])
  })

  it('varias opciones vuelven a la URL como una sola selección, en un orden fijo', async () => {
    const panelOf = mountFilters(q())
    await panelOf.set('Qué buscás', ['desktop', 'notebook'])
    await panelOf.set('Marca del equipo', ['Lenovo', 'HP'])
    await panelOf.set('Placa de video', ['rtx-5050', 'rtx-4060'])
    await panelOf.set('Pantalla', ['grande', 'chica'])
    await panelOf.set('Departamento', ['Salto', 'Canelones'])
    expect(await panelOf.apply()).toMatchObject({
      tipo: 'notebook,desktop',
      marcaEquipo: 'HP,Lenovo',
      gpu: 'rtx-4060,rtx-5050',
      pantalla: 'chica,grande',
      departamento: 'Canelones,Salto',
    })
  })

  it('«piezas» y «todos» reemplazan lo elegido, y elegir un tipo los saca', async () => {
    const panelOf = mountFilters(q({ tipo: 'notebook' }))
    await panelOf.set('Qué buscás', ['notebook', 'piezas'])
    expect(panelOf.value('Qué buscás')).toEqual(['piezas'])
    await panelOf.set('Qué buscás', ['piezas', 'gpu'])
    expect(panelOf.value('Qué buscás')).toEqual(['gpu'])
    await panelOf.set('Qué buscás', ['gpu', 'cpu'])
    expect(panelOf.value('Qué buscás')).toEqual(['gpu', 'cpu'])
    await panelOf.set('Qué buscás', ['gpu', 'cpu', 'todos'])
    expect(panelOf.value('Qué buscás')).toEqual(['todos'])
    expect((await panelOf.apply()).tipo).toBe('todos')
  })

  it('vaciar un campo (la cruz de Vuetify deja la lista vacía) saca el filtro', async () => {
    const panelOf = mountFilters(q({ marca: 'intel,amd', estado: 'good' }))
    await panelOf.set('Marca del procesador', [])
    await panelOf.set('Estado declarado', [])
    expect(await panelOf.apply()).toMatchObject({ marca: '', estado: '' })
  })

  it('la línea sólo se ofrece para las marcas ya aplicadas, y cambiar de marca la vacía', async () => {
    const panelOf = mountFilters(q({ marcaEquipo: 'Lenovo', linea: 'thinkpad' }))
    expect(panelOf.has('Línea')).toBe(true)
    expect(panelOf.value('Línea')).toEqual(['thinkpad'])
    await panelOf.set('Marca del equipo', ['Lenovo', 'HP'])
    // Las líneas que hay son las de la marca anterior: no se muestran hasta aplicar.
    expect(panelOf.has('Línea')).toBe(false)
    expect(await panelOf.apply()).toMatchObject({ marcaEquipo: 'HP,Lenovo', linea: '' })
  })

  it('la misma marca elegida en otro orden sigue mostrando sus líneas', async () => {
    const panelOf = mountFilters(q({ marcaEquipo: 'HP,Lenovo' }))
    await panelOf.set('Marca del equipo', ['Lenovo', 'HP'])
    expect(panelOf.has('Línea')).toBe(true)
  })

  it('la placa exacta de un enlace se conserva hasta que se elige un modelo', async () => {
    const linked = q({ tipo: 'todos', placa: 'gpu:rtx-3060', procesador: 'cpu:i5-12400f' })
    const kept = mountFilters(linked)
    await kept.set('RAM mínima', '16')
    expect(await kept.apply()).toMatchObject({
      placa: 'gpu:rtx-3060',
      procesador: 'cpu:i5-12400f',
      ramMin: 16,
    })
    mounted?.app.unmount()
    mounted?.root.remove()
    setters.clear()
    values.clear()

    const replaced = mountFilters(linked)
    await replaced.set('Placa de video', ['rtx-5050'])
    expect(await replaced.apply()).toMatchObject({ placa: '', gpu: 'rtx-5050' })
  })

  it('cambiar la marca del procesador saca la familia y el procesador exacto', async () => {
    const panelOf = mountFilters(
      q({ marca: 'intel', familia: 'core-i5', procesador: 'cpu:i5-12400f' })
    )
    await panelOf.set('Marca del procesador', ['intel', 'amd'])
    expect(panelOf.value('Familia del procesador')).toEqual([])
    expect(await panelOf.apply()).toMatchObject({ marca: 'intel,amd', familia: '', procesador: '' })
  })

  it('servidor y gasto de luz se eligen, se aplican y se conservan', async () => {
    const panelOf = mountFilters(q({ servidor: '1' }))
    await panelOf.set('Gasto de luz prendida 24 horas', '10')
    expect(await panelOf.apply()).toMatchObject({ servidor: true, luzMax: 10 })
  })

  it('el orden elegido afuera del panel no se pierde al aplicar', async () => {
    const panelOf = mountFilters(q({ orden: 'rendimiento' }))
    await panelOf.set('Placa de video', ['rtx-4060'])
    expect((await panelOf.apply()).orden).toBe('rendimiento')
  })
})

// El control de selección múltiple del panel, compilado de verdad. Lo que importa de él: que sea
// múltiple, que con `search` sea un buscador, y que la ficha de lo elegido lleve el nombre solo
// (el conteo queda en la lista), que es lo que deja entrar las fichas en la columna de 205 px.
describe('el control de selección múltiple', () => {
  interface Item {
    title: string
    value: string
    label?: string
  }
  const list = (kind: string) =>
    vue.defineComponent({
      inheritAttrs: false,
      props: {
        items: { type: Array as () => Item[], default: () => [] },
        modelValue: { type: Array as () => string[], default: () => [] },
        multiple: Boolean,
        chips: Boolean,
        closableChips: Boolean,
        clearOnSelect: Boolean,
      },
      setup:
        (props, { slots, attrs }) =>
        () =>
          vue.h(
            'div',
            {
              'data-kind': kind,
              'data-label': attrs.label,
              'data-flags': [props.multiple, props.chips, props.closableChips, props.clearOnSelect]
                .map(flag => (flag ? 1 : 0))
                .join(''),
            },
            props.items
              .filter(item => props.modelValue.includes(item.value))
              .map(item => slots.chip?.({ item, props: { closable: true } }))
          ),
    })
  const chip = vue.defineComponent({
    props: { text: { type: String, default: '' } },
    setup: props => () => vue.h('span', { class: 'chip' }, props.text),
  })
  const ManySelect = evaluateComponent(
    compileComponent('components/directory/ManySelect.vue', 'pc-many'),
    {},
    {
      'vuetify/components': { VChip: chip },
      '~/pickers/VSelect': { VSelect: list('select') },
      '~/pickers/VAutocomplete': { VAutocomplete: list('autocomplete') },
    }
  )
  const ITEMS: Item[] = [
    { title: 'RTX 4060 (35)', value: 'rtx-4060', label: 'RTX 4060' },
    { title: 'RTX 5050 (24)', value: 'rtx-5050', label: 'RTX 5050' },
    { title: 'DDR4', value: 'ddr4' },
  ]
  const render = (props: Record<string, unknown>) => {
    const root = document.createElement('div')
    const app = vue.createApp({ render: () => vue.h(ManySelect, props) })
    app.mount(root)
    const out = {
      kind: root.firstElementChild?.getAttribute('data-kind'),
      label: root.firstElementChild?.getAttribute('data-label'),
      flags: root.firstElementChild?.getAttribute('data-flags'),
      chips: [...root.querySelectorAll('.chip')].map(el => el.textContent),
    }
    app.unmount()
    return out
  }

  it('es múltiple y con fichas, y la ficha lleva el nombre sin el conteo', () => {
    const out = render({
      items: ITEMS,
      modelValue: ['rtx-4060', 'rtx-5050', 'ddr4'],
      label: 'Placa de video',
    })
    expect(out).toEqual({
      kind: 'select',
      label: 'Placa de video',
      flags: '1110',
      // Sin `label`, la ficha muestra el `title`.
      chips: ['RTX 4060', 'RTX 5050', 'DDR4'],
    })
  })

  it('con `search` es un buscador que se vacía al elegir', () => {
    const out = render({ items: ITEMS, modelValue: ['rtx-5050'], search: true })
    expect(out.kind).toBe('autocomplete')
    expect(out.flags).toBe('1111')
    expect(out.chips).toEqual(['RTX 5050'])
  })
})
