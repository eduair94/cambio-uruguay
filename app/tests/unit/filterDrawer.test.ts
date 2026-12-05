import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  FILTER_DRAWER_CLASS,
  FILTER_DRAWER_TRANSITION,
  filterDrawerContentStyle,
} from '../../utils/filterDrawer'

/**
 * El panel de filtros de los directorios cuando es popup (utils/filterDrawer.ts,
 * composables/useFilterDrawer.ts). Medido el 4/12/2026 a 390 px: 0 de 15 portales abren los filtros
 * como cajón lateral en el teléfono, así que ahí es pantalla completa y sube desde abajo; en la
 * tablet sigue el cajón de 420 px. Hasta ese día había CINCO copias del cajón (alquileres, el panel
 * de los directorios, ventas, oportunidades y presupuesto), cada una con su estilo, su transición y
 * su escucha de la ventana visual: el trinquete de abajo impide que vuelvan.
 */
const APP = join(__dirname, '..', '..')
const read = (path: string) => readFileSync(join(APP, path), 'utf8')

/** Los dos que además conservan una clase propia, que buscan pruebas y scripts. */
const PANELS = {
  'components/rentals/SearchFilters.vue': 'rental-filters-drawer',
  'components/directory/FilterPanel.vue': 'car-filters-drawer',
} as const
/** Todos los paneles de filtros que se abren como popup. */
const ALL_PANELS = [
  ...Object.keys(PANELS),
  'components/property-sales/SearchFilters.vue',
  'components/property-opportunities/Filters.vue',
  'components/rentals/BudgetRentals.vue',
]

describe('forma del panel de filtros', () => {
  it('en el teléfono ocupa la pantalla entera con el alto de la ventana visual', () => {
    const style = filterDrawerContentStyle(true, { height: 500, top: 12 })
    expect(style).toMatchObject({
      width: '100%',
      maxWidth: '100%',
      height: '500px',
      top: '12px',
      left: '0',
      right: '0',
      margin: '0',
    })
  })

  it('en la tablet es el cajón de 420 px contra el fin de línea, también de derecha a izquierda', () => {
    const ltr = filterDrawerContentStyle(false, { height: 900, top: 0 })
    expect(ltr).toMatchObject({
      width: 'min(420px, calc(100vw - 24px))',
      height: '900px',
      right: '0',
      left: 'auto',
    })
    expect(filterDrawerContentStyle(false, null, true)).toMatchObject({ left: '0', right: 'auto' })
  })

  it('antes de leer la ventana visual vale el alto dinámico de la pantalla', () => {
    for (const sheet of [true, false])
      expect(filterDrawerContentStyle(sheet, null)).toMatchObject({ height: '100dvh', top: '0px' })
  })
})

describe('una sola copia del cajón', () => {
  it('los dos paneles usan el composable y conservan su clase, su id y su data-testid', () => {
    for (const [path, own] of Object.entries(PANELS)) {
      const text = read(path)
      expect(text, path).toContain('useFilterDrawer(() => props.mobile && props.open)')
      expect(text, path).toContain(`class: [drawerProps.value.class, '${own}']`)
      expect(text, path).toMatch(/'data-testid': '(rental|car)-mobile-filters-dialog'/)
    }
  })

  it('todos los paneles de filtros toman la forma del composable', () => {
    for (const path of ALL_PANELS) {
      const text = read(path)
      expect(text, path).toMatch(/const \{ drawerProps \} = useFilterDrawer\(\(\) => /)
      expect(text, path).toContain('...drawerProps.value,')
    }
  })

  it('ninguno vuelve a declarar su forma, su transición ni la ventana visual', () => {
    const own =
      /visualViewport|translate[XY]\(|min\(420px|-drawer-transition|slide-x-reverse|innerHeight/
    const loose = ALL_PANELS.filter(path => own.test(read(path)))
    expect(loose).toEqual([])
  })

  it('el CSS de las dos formas vive una vez, en la hoja global de diálogos', () => {
    const css = read('assets/css/dialogs.css')
    const sheet = FILTER_DRAWER_TRANSITION.sheet
    const side = FILTER_DRAWER_TRANSITION.side
    expect(css).toContain(`.${FILTER_DRAWER_CLASS} > .v-overlay__content.${sheet}-enter-active`)
    expect(css).toMatch(
      new RegExp(`\\.${sheet}-enter-from,[^{]*\\{\\s*transform: translateY\\(100%\\)`)
    )
    expect(css).toMatch(
      new RegExp(`\\.${side}-enter-from,[^{]*\\{\\s*transform: translateX\\(100%\\)`)
    )
    expect(css).toMatch(
      /\.v-locale--is-rtl > \.v-overlay__content\.cu-filter-drawer-side-enter-from,[^{]*\{\s*transform: translateX\(-100%\)/
    )
    expect(css).toMatch(
      /prefers-reduced-motion: reduce\)\s*\{\s*\.cu-filter-drawer > \.v-overlay__content/
    )
    // Sin capa: le tiene que ganar al CSS del diálogo de Vuetify también en dev.
    const layer = css.indexOf('@layer')
    const layerEnd = css.indexOf('\n}\n', layer)
    expect(css.indexOf('.cu-filter-drawer >')).toBeGreaterThan(layerEnd)
  })
})
