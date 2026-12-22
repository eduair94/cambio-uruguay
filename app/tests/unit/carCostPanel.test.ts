// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { carOwnershipCosts } from '../../utils/carAdvisor'
import * as carEconomyUnits from '../../utils/carEconomyUnits'
import * as carOwnershipUtils from '../../utils/carOwnership'
import * as carsUtils from '../../utils/cars'
import type { PublicCarListing } from '../../utils/carsPublic'
import * as patenteCalculator from '../../utils/patenteCalculator'
import * as vehicleCosts from '../../utils/vehicleCosts'
import type { CarCostChoice, VehicleCostOptions } from '../../utils/vehicleCosts'

// El desglose que abre una tarjeta y el de la ficha, con Vuetify reemplazado por dobles: se prueba lo que
// el sitio le pasa y lo que hace con lo que la persona elige.

type Attrs = Record<string, unknown>

const smAndDown = vue.ref(false)
const economyUnit = vue.ref<carEconomyUnits.CarEconomyUnit>('per100')
const preference = vue.ref<CarCostChoice | null>(null)
/** Lo último que recibió cada componente de afuera, para mirarlo y para disparar sus eventos. */
const received: Record<string, Attrs> = {}

const double = (name: string, render?: (slots: vue.Slots, attrs: Attrs) => unknown) =>
  vue.defineComponent({
    name,
    inheritAttrs: false,
    setup:
      (_, { attrs, slots }) =>
      () => {
        received[name] = { ...attrs }
        return (render ? render(slots, attrs) : slots.default?.()) as vue.VNodeChild
      },
  })
const overlay = (name: string) =>
  double(name, (slots, attrs) => (attrs.modelValue ? slots.default?.() : null))

const modules: Record<string, unknown> = {
  vue,
  vuetify: { useDisplay: () => ({ smAndDown }) },
  'vuetify/components': { VBottomSheet: overlay('VBottomSheet'), VMenu: overlay('VMenu') },
  '~/utils/carEconomyUnits': carEconomyUnits,
  '~/utils/carOwnership': carOwnershipUtils,
  '~/utils/cars': carsUtils,
  '~/utils/patenteCalculator': patenteCalculator,
  '~/utils/vehicleCosts': vehicleCosts,
}

function load(path: string): vue.Component {
  const filename = join(__dirname, '..', '..', 'components', path)
  const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
  const { content } = compileScript(descriptor, { id: path, inlineTemplate: true })
  const { outputText } = ts.transpileModule(content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {} as { default: vue.Component }
  const globals = {
    ref: vue.ref,
    computed: vue.computed,
    watch: vue.watch,
    useId: vue.useId,
    useLocalePath: () => (to: string) => to,
    useCarCostPreference: () => preference,
    useCarEconomyUnit: () => ({ unit: economyUnit }),
  }
  new Function('exports', 'require', ...Object.keys(globals), outputText)(
    exports,
    (name: string) => modules[name],
    ...Object.values(globals)
  )
  return exports.default
}

const button = double('VBtn', (slots, attrs) => vue.h('button', attrs, slots.default?.()))
let app: vue.App | null = null
async function mount(component: vue.Component, props: () => Attrs): Promise<HTMLElement> {
  app = vue.createApp({ render: () => vue.h(component, props()) })
  app.component('VBtn', button)
  app.component('NuxtLink', double('NuxtLink'))
  for (const name of [
    'VCard',
    'VCardText',
    'VProgressLinear',
    'VBtnToggle',
    'VAlert',
    'VChip',
    'VChipGroup',
    'DialogHeader',
    'VehiclesCoverPicker',
    'VehiclesCostTable',
  ])
    app.component(name, double(name))
  app.component(
    'VTextField',
    double('VTextField', (_, attrs) => {
      received[String(attrs['data-testid'])] = { ...attrs }
      return null
    })
  )
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  await settle()
  return host
}
const settle = () => new Promise(resolve => setTimeout(resolve))
const send = async (name: string, event: string, value?: unknown) => {
  ;(received[name]![event] as (value?: unknown) => void)(value)
  await settle()
}

const costs = {
  ...carOwnershipCosts(
    {
      fuel: 'nafta',
      litersPer100Km: 6.5,
      partsIndex: null,
      annualDrop: null,
      priceUsd: 12_000,
      year: 2019,
      kmYear: 12_000,
    },
    {
      usdUyu: 40,
      typicalDrop: 0.06,
      prices: { super95: 90, gasoil50s: 62 },
      fuelFallback: new Map(),
    }
  ),
  kmYear: 12_000,
  fuel: 'nafta' as const,
  fuelAssumed: false,
  usdUyu: 40,
  fuelPrices: { super95: 90, gasoil50s: 62, asOf: '2026-11-29' },
  insurance: {
    terceros: null,
    total: { maxUsd: null, p25: 34_000, median: 42_000, p75: 60_000, adverts: 15, sellers: 9 },
  },
}

/** Un aviso de Montevideo con el todo riesgo medido por zona (como lo arma `buildCarCosts`). */
const zoned = {
  ...costs,
  insurance: {
    terceros: null,
    total: {
      ...costs.insurance.total,
      zone: { zone: 'montevideo' as const, factor: 1, adverts: 186, sellers: 78 },
    },
    zone: 'montevideo' as const,
    zones: {
      montevideo: { factor: 1, adverts: 186, sellers: 78 },
      interior: { factor: 0.79, adverts: 34, sellers: 17 },
    },
  },
}

const answers: Array<() => Promise<unknown>> = []
let requests = 0
beforeEach(() => {
  requests = 0
  answers.length = 0
  smAndDown.value = false
  preference.value = null
  ;(globalThis as Attrs).$fetch = () => {
    requests += 1
    return (answers.shift() ?? (() => Promise.resolve({ costs })))()
  }
})
afterEach(() => {
  app?.unmount()
  document.body.innerHTML = ''
})

describe('el desglose que abre el costo de una tarjeta', () => {
  const CostPanel = load('cars/CostPanel.vue')
  const car = { key: 'ml-a', brand: 'Fiat', model: 'Uno', year: 2019, ownership: null }
  const open = vue.ref(true)
  const listed = vue.ref<carOwnershipUtils.CarCostPreference>({ cover: 'soa', km: 12_000 })
  const activator = document.createElement('button')
  const panel = (over: Attrs = {}) =>
    mount(CostPanel, () => ({
      car: { ...car, ...over } as unknown as PublicCarListing,
      preference: listed.value,
      adjustable: true,
      activator,
      modelValue: open.value,
      'onUpdate:modelValue': (value: boolean) => (open.value = value),
    }))
  beforeEach(() => {
    open.value = true
    listed.value = { cover: 'soa', km: 12_000 }
    document.body.append(activator)
  })

  it('en escritorio el menú se comporta como el diálogo que anuncia el botón', async () => {
    await panel()
    expect(received.VMenu).toMatchObject({
      activator,
      openOnClick: false,
      activatorProps: { 'aria-haspopup': 'dialog', 'aria-expanded': 'true' },
      role: 'dialog',
      retainFocus: true,
      openOnArrow: false,
    })
  })

  it('la hoja del teléfono también sabe a qué botón devolver el foco', async () => {
    smAndDown.value = true
    await panel()
    expect(received.VBottomSheet).toMatchObject({
      activator,
      openOnClick: false,
      activatorProps: { 'aria-haspopup': 'dialog' },
      scrollable: true,
    })
  })

  it('la cruz lo cierra y devuelve el foco al botón', async () => {
    await panel()
    await send('DialogHeader', 'onClose')
    expect(open.value).toBe(false)
    expect(document.activeElement).toBe(activator)
  })

  it('si el pedido falló, abrir de nuevo lo repite; con respuesta o en curso, no', async () => {
    let finish = (_: unknown): void => {}
    answers.push(
      () => Promise.reject(new Error('503')),
      () => new Promise(resolve => (finish = resolve))
    )
    const host = await panel()
    expect(host.textContent).toContain('No pudimos cargar el desglose')
    const reopen = async () => {
      open.value = false
      await settle()
      open.value = true
      await settle()
    }
    await reopen()
    expect(requests).toBe(2)
    expect(host.textContent).not.toContain('No pudimos')
    await reopen()
    expect(requests).toBe(2)
    finish({ costs })
    await settle()
    expect((received.VehiclesCostTable!.items as unknown[]).length).toBeGreaterThan(0)
    await reopen()
    expect(requests).toBe(2)
  })

  it('un filtro nuevo no borra la cotización; un seguro nuevo en la lista, sí', async () => {
    await panel()
    await send('VehiclesCoverPicker', 'onUpdate:cover', 'own')
    await send('VehiclesCoverPicker', 'onUpdate:own', '38.450,00')
    listed.value = { cover: 'soa', km: 12_000 }
    await settle()
    expect(received.VehiclesCoverPicker).toMatchObject({ cover: 'own', own: '38.450,00' })
    listed.value = { cover: 'soa', km: 20_000 }
    await settle()
    expect(received.VehiclesCoverPicker!.cover).toBe('own')
    expect(received.VBtnToggle!.modelValue).toBe(20_000)
    listed.value = { cover: 'total', km: 20_000 }
    await settle()
    expect(received.VehiclesCoverPicker!.cover).toBe('total')
  })

  it('«Ver la ficha» deja dicho con qué seguro y kilómetros se estaba mirando', async () => {
    const host = await panel()
    const detail = () => host.querySelector<HTMLElement>('[data-testid="car-cost-detail"]')!.click()
    await send('VehiclesCoverPicker', 'onUpdate:cover', 'total')
    await send('VBtnToggle', 'onUpdate:modelValue', 8_000)
    detail()
    expect(preference.value).toEqual({ cover: 'total', km: 8_000 })
    await send('VehiclesCoverPicker', 'onUpdate:cover', 'own')
    await send('VehiclesCoverPicker', 'onUpdate:own', '38.450,00')
    detail()
    expect(preference.value).toEqual({
      cover: 'own',
      km: 8_000,
      own: { carKey: 'ml-a', annualUyu: 38_450 },
    })
  })

  it('ofrece contar el seguro propio con un enlace al formulario de la ficha, sin cambiar la elección', async () => {
    const host = await panel()
    expect(received.NuxtLink).toMatchObject({
      to: `${carsUtils.carPath('ml-a')}#${carOwnershipUtils.CAR_INSURANCE_ANSWER_ANCHOR}`,
      'data-testid': 'car-cost-insurance-answer',
    })
    expect(host.textContent).toContain('¿Ya lo aseguraste? Contá cuánto pagás')
    expect(preference.value).toBeNull()
  })
})

describe('dónde va a estar el auto', () => {
  const CostPanel = load('cars/CostPanel.vue')
  const car = {
    key: 'ml-a',
    brand: 'Fiat',
    model: 'Uno',
    year: 2019,
    ownership: {
      patente: { annualUyu: 20_000, basis: 'price', adverts: null, sellers: null },
      monthly: { total12: 99_999 },
    },
  }
  const panel = () =>
    mount(CostPanel, () => ({
      car: car as unknown as PublicCarListing,
      preference: { cover: 'total', km: 12_000 },
      adjustable: true,
      modelValue: true,
    }))
  const voluntary = () =>
    (received.VehiclesCostTable!.items as Array<{ id: string; annualUyu: number }>).find(
      item => item.id === 'voluntario'
    )
  const total = (host: HTMLElement) =>
    host.querySelector('[data-testid="car-cost-panel-total"]')?.textContent ?? ''

  it('arranca en la zona del aviso con la cifra de la lista; otra zona cambia sólo el todo riesgo', async () => {
    answers.push(() => Promise.resolve({ costs: zoned }))
    const host = await panel()
    expect(received.VehiclesCoverPicker).toMatchObject({ zone: 'montevideo' })
    expect((received.VehiclesCoverPicker!.zones as unknown[]).length).toBe(3)
    expect(voluntary()?.annualUyu).toBe(42_000)
    expect(total(host)).toContain('$ 99.999')
    const before = (received.VehiclesCostTable!.items as Array<{ id: string }>).filter(
      item => item.id !== 'voluntario'
    )
    await send('VehiclesCoverPicker', 'onUpdate:zone', 'interior')
    // Guardada al elegirla: el próximo panel la tiene aunque no se toque «Ver la ficha».
    expect(preference.value?.zone).toBe('interior')
    expect(voluntary()?.annualUyu).toBe(33_200)
    expect(total(host)).not.toContain('99.999')
    expect(
      (received.VehiclesCostTable!.items as Array<{ id: string }>).filter(
        item => item.id !== 'voluntario'
      )
    ).toEqual(before)
    host.querySelector<HTMLElement>('[data-testid="car-cost-detail"]')!.click()
    expect(preference.value).toEqual({ cover: 'total', km: 12_000, zone: 'interior' })
  })

  it('sigue la zona que la persona eligió en otro aviso', async () => {
    preference.value = { cover: 'total', km: 12_000, zone: 'interior' }
    answers.push(() => Promise.resolve({ costs: zoned }))
    await panel()
    expect(received.VehiclesCoverPicker).toMatchObject({ zone: 'interior' })
    expect(voluntary()?.annualUyu).toBe(33_200)
  })

  it('los filtros del directorio no borran la zona', () => {
    const source = readFileSync(
      join(__dirname, '..', '..', 'pages', 'autos-usados-uruguay', 'index.vue'),
      'utf8'
    )
    expect(source).toMatch(/const zone = costPreference\.value\?\.zone/)
    expect(source).toContain('costPreference.value = { ...next, ...(zone && { zone }) }')
  })
})

describe('el desglose de la ficha y del tasador', () => {
  const CostBreakdown = load('vehicles/CostBreakdown.vue')
  let asked: VehicleCostOptions | null = null
  const breakdown = (choice?: CarCostChoice, source: typeof costs = costs) =>
    mount(CostBreakdown, () => ({
      vehicle: 'auto',
      build: (options: VehicleCostOptions) => {
        asked = options
        return vehicleCosts.carCostItems(source, options)
      },
      defaultKmYear: 12_000,
      priceLabel: 'el precio del aviso',
      priceText: 'US$ 12.000',
      insurance: vehicleCosts.carInsuranceChoices(source),
      preference: choice,
    }))

  it('la zona arranca en la del aviso o en la que eligió la persona, y la elige ella', async () => {
    await breakdown({ cover: 'total', km: 12_000 }, zoned)
    expect(asked).toMatchObject({ cover: 'total', zone: 'montevideo' })
    const totalOption = () =>
      (received.VehiclesCoverPicker!.options as Array<{ value: string; price: string }>).find(
        option => option.value === 'total'
      )?.price
    expect(totalOption()).toBe('+ $ 3.500 por mes')
    await send('VehiclesCoverPicker', 'onUpdate:zone', 'interior')
    expect(asked!.zone).toBe('interior')
    expect(totalOption()).toBe('+ $ 2.767 por mes')
    app?.unmount()
    await breakdown({ cover: 'total', km: 12_000, zone: 'interior' }, zoned)
    expect(asked!.zone).toBe('interior')
    app?.unmount()
    await breakdown({ cover: 'total', km: 12_000 })
    expect(asked!.zone).toBeNull()
    expect(received.VehiclesCoverPicker!.zones).toEqual([])
  })

  it('una entrada directa abre con el SOA y 12.000 km', async () => {
    await breakdown()
    expect(asked).toMatchObject({ cover: 'soa', kmYear: 12_000, ownInsuranceUyu: 0 })
  })

  it('sigue de lo elegido, con los km exactos hasta que la persona escribe los suyos', async () => {
    await breakdown({ cover: 'total', km: 8_000 })
    expect(asked).toMatchObject({ cover: 'total', kmYear: 8_000 })
    expect(received['vehicle-cost-km']!.modelValue).toBe('667')
    await send('vehicle-cost-km', 'onUpdate:modelValue', '1.000')
    expect(asked!.kmYear).toBe(12_000)
  })

  it('trae la cotización, lee los centavos y no calcula con un monto por encima del tope', async () => {
    const host = await breakdown({
      cover: 'own',
      km: 12_000,
      own: { carKey: 'ml-a', annualUyu: 38_450 },
    })
    expect(asked).toMatchObject({ cover: 'own', ownInsuranceUyu: 38_450 })
    expect(host.textContent).toContain('El seguro es el que escribiste vos')
    await send('VehiclesCoverPicker', 'onUpdate:own', '40.000,50')
    expect(asked!.ownInsuranceUyu).toBe(40_000)
    await send('vehicle-cost-extra', 'onUpdate:modelValue', '3.000,00')
    expect(asked!.extraMonthlyUyu).toBe(3_000)
    await send('VehiclesCoverPicker', 'onUpdate:own', '3.845.000')
    expect(asked!.ownInsuranceUyu).toBe(0)
    expect(host.textContent).toContain('Sin seguro voluntario')
  })
})

describe('la pregunta de la zona', () => {
  const picker = (cover: string, source: typeof costs) =>
    mount(load('vehicles/CoverPicker.vue'), () => ({
      cover,
      own: '',
      zone: 'montevideo',
      options: vehicleCosts.carCoverOptions(source),
      zones: vehicleCosts.carInsuranceChoices(source).zones,
    }))
  it('sólo con todo riesgo y sólo si alguna zona cambia la cifra', async () => {
    expect((await picker('total', zoned)).textContent).toContain('¿Dónde vas a tener el auto?')
    expect(received.VBtnToggle).toMatchObject({ modelValue: 'montevideo' })
    app?.unmount()
    expect((await picker('terceros', zoned)).textContent).not.toContain('¿Dónde')
    app?.unmount()
    expect((await picker('total', costs)).textContent).not.toContain('¿Dónde')
  })
})

describe('el campo de «Otro precio»', () => {
  it('avisa cuando el monto pasa el tope', async () => {
    const own = vue.ref('38.450,00')
    await mount(load('vehicles/CoverPicker.vue'), () => ({
      cover: 'own',
      own: own.value,
      options: vehicleCosts.carCoverOptions(costs),
    }))
    expect(received['vehicle-cost-own']).toMatchObject({ 'error-messages': '' })
    own.value = '3.845.000'
    await settle()
    expect(received['vehicle-cost-own']!['error-messages']).toContain('500.000 por año')
  })
})
