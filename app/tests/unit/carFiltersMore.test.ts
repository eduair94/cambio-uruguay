// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { useLiveFilters } from '../../composables/useLiveFilters'
import * as advertFacts from '../../utils/advertFacts'
import * as autoTranslateUtils from '../../utils/autoTranslate'
import * as carEconomyUnits from '../../utils/carEconomyUnits'
import * as carElectricUtils from '../../utils/carElectric'
import * as carOwnershipUtils from '../../utils/carOwnership'
import * as carSaleSpeedUtils from '../../utils/carSaleSpeed'
import * as carPartsUtils from '../../utils/carParts'
import * as carReviewsUtils from '../../utils/carReviews'
import * as carSizeUtils from '../../utils/carSize'
import * as carsUtils from '../../utils/cars'
import { CAR_COLORS, CAR_FUELS, normalizeCarsQuery, type CarsQuery } from '../../utils/cars'

// El cajón de filtros de /autos-usados-uruguay tardaba 1.224 ms en abrir a 4× de CPU (+467 nodos)
// y la mitad de esos nodos eran los doce controles de «Más filtros»: el plegable (un <details>
// nativo hasta el 2026-11-30, hoy un CollapsibleSection) montaba igual sus nueve VSelect y tres
// VCheckbox con el grupo cerrado. La regla: el grupo no monta sus campos hasta que se abre por
// primera vez (`:eager="translatedBody"`, el panel de Vuetify es perezoso); abierto una vez quedan
// montados, para que el panel se cierre con su animación. Lo que el lector eligió ahí —o lo que
// trae la URL— se sigue aplicando con el grupo cerrado, porque vive en `draft` y no en los controles.
// Excepción: en una página traducida por máquina el grupo se monta siempre, porque la traducción
// del cuerpo sólo conoce las frases que el servidor dibujó (plugins/auto-translate.ts).

const APP = join(__dirname, '..', '..')
const filename = join(APP, 'components/cars/Filters.vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })

function elements(node: any): any[] {
  return [node, ...(node.children || []).flatMap(elements)]
}

const FACETS = { brands: [], models: [], departments: [], sources: [], bodies: [] }

/** Lo que plugins/auto-translate.ts deja en `useState('auto-translate')`; null = sin plugin. */
type TranslationState = { locale: string; embargoed: boolean } | null

/** El componente compilado de verdad, con Vuetify y el panel reemplazados por stubs mínimos. */
function loadFilters(translation: TranslationState): vue.Component {
  const { content } = compileScript(descriptor, { id: 'car-filters-more', inlineTemplate: true })
  const { outputText } = ts.transpileModule(content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const modules: Record<string, unknown> = {
    vue,
    '~/utils/cars': carsUtils,
    '~/utils/advertFacts': advertFacts,
    '~/utils/carEconomyUnits': carEconomyUnits,
    '~/utils/carElectric': carElectricUtils,
    '~/utils/carSize': carSizeUtils,
    '~/utils/carSaleSpeed': carSaleSpeedUtils,
    '~/utils/carParts': carPartsUtils,
    '~/utils/carReviews': carReviewsUtils,
    '~/utils/autoTranslate': autoTranslateUtils,
    '~/utils/carOwnership': carOwnershipUtils,
  }
  const exports = {} as { default: vue.Component }
  // Las auto-importaciones de Nuxt que usa el componente.
  new Function(
    'exports',
    'require',
    'reactive',
    'ref',
    'computed',
    'watch',
    'useState',
    'useLiveFilters',
    'useCarEconomyUnit',
    outputText
  )(
    exports,
    (name: string) => {
      if (name in modules) return modules[name]
      throw new Error(`Unexpected module ${name}`)
    },
    vue.reactive,
    vue.ref,
    vue.computed,
    vue.watch,
    (key: string) => {
      if (key !== 'auto-translate') throw new Error(`Unexpected state ${key}`)
      return vue.ref(translation)
    },
    useLiveFilters,
    () => ({ unit: vue.ref('distance') })
  )
  return exports.default
}

/** Los controles montados, por etiqueta: así el test escribe en uno como lo haría el lector. */
const fields = new Map<string, (value: unknown) => void>()

/** Un control de Vuetify reducido a su etiqueta y su v-model. */
const field = vue.defineComponent({
  props: { label: { type: String, default: '' }, modelValue: { default: null } },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    fields.set(props.label, value => emit('update:modelValue', value))
    vue.onUnmounted(() => fields.delete(props.label))
    return () => vue.h('div', { 'data-field': props.label })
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

/**
 * CollapsibleSection reducido a lo que importa acá: `v-model:open`, el slot del título y el
 * cuerpo perezoso del panel de Vuetify (`useLazy`): sin `eager` no se dibuja hasta la primera
 * vez que se abre, y después queda.
 */
const collapsible = vue.defineComponent({
  props: { open: { type: Boolean, default: false }, eager: { type: Boolean, default: true } },
  emits: ['update:open'],
  setup(props, { slots, emit }) {
    const booted = vue.ref(props.open)
    vue.watch(
      () => props.open,
      open => {
        if (open) booted.value = true
      }
    )
    return () =>
      vue.h('section', { 'data-open': String(props.open) }, [
        vue.h(
          'button',
          { type: 'button', 'data-toggle': '', onClick: () => emit('update:open', !props.open) },
          slots.title?.()
        ),
        props.eager || booted.value ? slots.default?.() : null,
      ])
  },
})

let mounted: { app: vue.App; root: HTMLElement } | null = null
afterEach(() => {
  mounted?.app.unmount()
  mounted?.root.remove()
  mounted = null
  fields.clear()
})

function mountFilters(initial: CarsQuery, translation: TranslationState = null) {
  const Filters = loadFilters(translation)
  const query = vue.shallowRef(initial)
  const applied: CarsQuery[] = []
  const app = vue.createApp({
    render: () =>
      vue.h(Filters, {
        query: query.value,
        facets: FACETS,
        onApply: (next: CarsQuery) => applied.push(next),
      }),
  })
  app.component('DirectoryFilterPanel', panel)
  app.component('CollapsibleSection', collapsible)
  for (const name of ['VSelect', 'VTextField', 'VCheckbox']) app.component(name, field)
  app.config.warnHandler = () => {}
  const root = document.createElement('div')
  document.body.appendChild(root)
  app.mount(root)
  mounted = { app, root }
  const group = () => root.querySelector('section.car-filters__more') as HTMLElement
  const isOpen = () => group().dataset.open === 'true'
  return {
    root,
    query,
    applied,
    isOpen,
    has: (label: string) => root.querySelector(`[data-field="${label}"]`) !== null,
    async toggle(open: boolean) {
      if (isOpen() !== open) (group().querySelector('[data-toggle]') as HTMLButtonElement).click()
      await vue.nextTick()
    },
    async apply() {
      ;(root.querySelector('[data-testid="apply"]') as HTMLButtonElement).click()
      await vue.nextTick()
      return applied.at(-1)!
    },
  }
}

describe('«Más filtros» del directorio de autos', () => {
  it('el panel sólo es eager con el cuerpo traducido', () => {
    const all = elements(descriptor.template!.ast)
    const group = all.find(
      node =>
        node.tag === 'CollapsibleSection' &&
        node.props.some((prop: any) => prop.value?.content?.includes('car-filters__more'))
    )
    expect(group, '<CollapsibleSection>').toBeTruthy()
    const eager = group.props.find(
      (prop: any) => prop.type === 7 && prop.name === 'bind' && prop.arg?.content === 'eager'
    )
    expect(eager?.exp?.content).toBe('translatedBody')
    // El encabezado sigue en el HTML, con su testid, aunque el grupo esté cerrado.
    expect(all.some(node => node.tag === 'details' || node.tag === 'summary')).toBe(false)
    expect(
      elements(group).some((node: any) =>
        node.props?.some((p: any) => p.value?.content === 'car-filters-more')
      )
    ).toBe(true)
  })

  it('cerrado y sin filtros puestos no monta ninguno de sus controles', async () => {
    const view = mountFilters(normalizeCarsQuery({}))
    await vue.nextTick()
    expect(view.isOpen()).toBe(false)
    expect(view.root.querySelector('[data-testid="car-filters-more"]')).not.toBeNull()
    for (const label of ['Caja', 'Color', 'Departamento', 'Bajó de precio']) {
      expect(view.has(label), label).toBe(false)
    }
    // Los campos de arriba sí están.
    expect(view.has('Marca')).toBe(true)
    expect(view.has('Combustible')).toBe(true)
    expect(view.has('Km máximo')).toBe(true)
  })

  it('abrirlo monta los campos y cerrarlo los deja, para que el panel anime el cierre', async () => {
    const view = mountFilters(normalizeCarsQuery({}))
    await view.toggle(true)
    expect(view.has('Color')).toBe(true)
    expect(view.has('Sin deuda ni choque declarados')).toBe(true)
    await view.toggle(false)
    expect(view.isOpen()).toBe(false)
    expect(view.has('Color')).toBe(true)
  })

  it('un filtro de la URL abre el grupo solo, y se sigue aplicando con el grupo cerrado', async () => {
    const fuel = CAR_FUELS[0]!
    const view = mountFilters(normalizeCarsQuery({ fuel, priceDrop: '1' }))
    await vue.nextTick()
    expect(view.isOpen()).toBe(true)
    expect(view.has('Bajó de precio')).toBe(true)
    await view.toggle(false)
    expect(view.isOpen()).toBe(false)
    const applied = await view.apply()
    expect(applied.fuel).toEqual([fuel])
    expect(applied.priceDrop).toBe(true)
  })

  it('lo elegido adentro del grupo sobrevive a cerrarlo', async () => {
    const color = CAR_COLORS[0]!
    const view = mountFilters(normalizeCarsQuery({}))
    await view.toggle(true)
    fields.get('Color')!(color)
    await vue.nextTick()
    await view.toggle(false)
    expect(view.isOpen()).toBe(false)
    const applied = await view.apply()
    expect(applied.color).toBe(color)
  })

  it('una URL nueva con un filtro del grupo lo abre aunque el lector lo haya cerrado', async () => {
    const view = mountFilters(normalizeCarsQuery({}))
    await view.toggle(true)
    await view.toggle(false)
    expect(view.isOpen()).toBe(false)
    view.query.value = normalizeCarsQuery({ department: carsUtils.CAR_DEPARTMENTS[0] })
    await vue.nextTick()
    await vue.nextTick()
    expect(view.isOpen()).toBe(true)
    expect(view.has('Departamento')).toBe(true)
    expect((await view.apply()).department).toBe(carsUtils.CAR_DEPARTMENTS[0])
  })

  it('una URL nueva con otro valor del mismo filtro se aplica con el grupo cerrado', async () => {
    const [first, second] = CAR_COLORS
    const view = mountFilters(normalizeCarsQuery({ color: first }))
    await vue.nextTick()
    expect(view.isOpen()).toBe(true)
    await view.toggle(false)
    view.query.value = normalizeCarsQuery({ color: second })
    await vue.nextTick()
    await vue.nextTick()
    // El conteo sigue en 1: el grupo no se reabre.
    expect(view.isOpen()).toBe(false)
    expect((await view.apply()).color).toBe(second)
  })

  it('la autonomía se elige arriba, y sólo si el combustible elegido la tiene', async () => {
    const view = mountFilters(normalizeCarsQuery({ fuel: 'electrico', autonomiaMin: '300' }))
    await vue.nextTick()
    expect(view.isOpen()).toBe(false)
    expect(view.has('Autonomía, desde')).toBe(true)
    expect((await view.apply()).autonomiaMin).toBe(300)
    fields.get('Combustible')!(['nafta'])
    await vue.nextTick()
    await vue.nextTick()
    expect(view.has('Autonomía, desde')).toBe(false)
    expect((await view.apply()).autonomiaMin).toBeNull()
  })

  it('en una página traducida por máquina el grupo cerrado monta sus campos igual', async () => {
    const view = mountFilters(normalizeCarsQuery({}), { locale: 'en', embargoed: false })
    await vue.nextTick()
    expect(view.isOpen()).toBe(false)
    for (const label of ['Caja', 'Color', 'Sin deuda ni choque declarados']) {
      expect(view.has(label), label).toBe(true)
    }
    // Siguen montados al cerrarlo: el texto tiene que estar en el HTML del servidor.
    await view.toggle(true)
    await view.toggle(false)
    expect(view.has('Color')).toBe(true)
  })

  it('en español, o con la traducción reservada por el libro de cambios, no los monta', async () => {
    for (const translation of [
      { locale: 'es', embargoed: false },
      { locale: 'en', embargoed: true },
    ]) {
      const view = mountFilters(normalizeCarsQuery({}), translation)
      await vue.nextTick()
      expect(view.has('Color'), JSON.stringify(translation)).toBe(false)
      mounted?.app.unmount()
      mounted?.root.remove()
      mounted = null
    }
  })
})
