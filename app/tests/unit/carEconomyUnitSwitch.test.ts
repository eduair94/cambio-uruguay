// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as vue from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as units from '../../utils/carEconomyUnits'
import { compileComponent, evaluateComponent } from './helpers/sfc'

// El botón chico de la celda «Consumo» (dueño, 22/12/2026): cambia km/L por L/100 km donde se lee y
// la elección queda guardada para todo el sitio.
const APP = join(__dirname, '..', '..')
const source = compileComponent('components/cars/EconomyUnitSwitch.vue', 'economy-switch')

let app: vue.App | null = null
let root: HTMLElement | null = null
afterEach(() => {
  app?.unmount()
  root?.remove()
})

function mount(props: Record<string, unknown> = {}) {
  const unit = vue.ref<units.CarEconomyUnit>('distance')
  const outer: string[] = []
  const Switch = evaluateComponent(
    source,
    {
      useCarEconomyUnit: () => ({ unit, set: (next: units.CarEconomyUnit) => (unit.value = next) }),
      useI18n: () => ({ t: (_key: string, values: { unit: string }) => values.unit }),
    },
    { '~/utils/carEconomyUnits': units }
  )
  app = vue.createApp({
    render: () =>
      vue.h('a', { href: '#ficha', onClick: () => outer.push('ficha') }, [vue.h(Switch, props)]),
  })
  app.component('VBtn', {
    setup:
      (_: unknown, { slots }: { slots: Record<string, () => unknown> }) =>
      () =>
        vue.h('button', { type: 'button' }, slots.default?.()),
  })
  root = document.createElement('div')
  document.body.appendChild(root)
  app.mount(root)
  return { unit, outer, button: root.querySelector('button')! }
}

describe('CarsEconomyUnitSwitch', () => {
  it('dice la unidad a la que pasa y va y vuelve, sin abrir la tarjeta que lo contiene', async () => {
    const { unit, outer, button } = mount()
    expect(button.textContent).toBe('L/100 km')
    button.click()
    await vue.nextTick()
    expect(unit.value).toBe('per100')
    expect(button.textContent).toBe('km/L')
    button.click()
    expect(unit.value).toBe('distance')
    expect(outer).toEqual([])
  })

  it('en un eléctrico habla de kWh, y sólo con ícono conserva el nombre', () => {
    expect(mount({ electric: true }).button.textContent).toBe('kWh/100 km')
    const { button } = mount({ iconOnly: true })
    expect(button.textContent).toBe('')
    expect(button.getAttribute('aria-label')).toBe('litros cada 100 km')
  })

  it.each([
    'pages/autos-usados-uruguay/[key].vue',
    'pages/autos-usados-uruguay/comparar.vue',
    'components/cars/ListingCard.vue',
    'components/cars/RiskCard.vue',
    'components/cars/compare/EvidenceTable.vue',
    'components/vehicles/CostTable.vue',
  ])('está donde se lee un consumo: %s', path => {
    expect(readFileSync(join(APP, path), 'utf8')).toContain('<CarsEconomyUnitSwitch')
  })
})

describe('las fichas de aviso se pueden compartir', () => {
  it.each([
    'pages/autos-usados-uruguay/[key].vue',
    'pages/motos-usadas-uruguay/aviso/[key].vue',
    'pages/computadoras-usadas-uruguay/aviso/[slug].vue',
  ])('%s: el botón va arriba a la derecha y el precio usa la clase común', path => {
    const page = readFileSync(join(APP, path), 'utf8')
    expect(page).toMatch(
      /<ListingTopbar :breadcrumbs="breadcrumbs"[^>]*>\s*<ShareButtons\s[^>]*compact/
    )
    expect(page.match(/<ShareButtons\b/g)).toHaveLength(1)
    expect(page).toMatch(/<h1 class="cu-section-title cu-listing-title/)
    expect(page).toContain('cu-listing-price')
  })
})
