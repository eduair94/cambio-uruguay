import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// The full-screen map says how it is controlled, and the visitor's point can be moved.
//
// Owner, 2026-12-21: «En la vista pantalla completa no puedo cambiar el punto del mapa de
// posición. Hacer los controles fáciles, intuitivos y agregar el cómo se controla en la parte
// inferior». Three pieces: the map lets the point be dragged and placed (off by default, so the
// other pages that draw a fixed point do not change), `map/ControlsLegend` writes the gestures at
// the bottom, and the discounts page wires both. What it looks like and that it works is
// tests/e2e/bankos-map-point.spec.ts; this file keeps the wiring from coming apart.

const app = resolve(__dirname, '../..')
const read = (file: string) => readFileSync(resolve(app, file), 'utf8')
const map = read('components/map/LocationsMap.vue')
const legend = read('components/map/ControlsLegend.vue')
const page = read('pages/descuentos-con-tarjeta-uruguay/index.vue')

describe('LocationsMap: the visitor’s point', () => {
  it('only moves where a page asks for it', () => {
    expect(map).toMatch(/userLocationMovable: false,/)
    expect(map).toMatch(/pickPoint: false,/)
  })

  it('tells the page where it was dropped, by pointer and by keyboard', () => {
    expect(map).toMatch(/'user-location-move': \[point: \{ lat: number; lng: number \}\]/)
    expect(map.match(/emit\('user-location-move'/g)).toHaveLength(2)
    for (const arrow of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
      expect(map).toContain(`${arrow}: [`)
    }
  })

  it('by touch drags only in full screen, where one finger moves the map and not the page', () => {
    // `freeGestures` is for a map that already fills the screen by itself (the one of a dialog).
    expect(map).toContain(
      'const ownsGestures = computed(() => fullscreen.value || props.freeGestures)'
    )
    expect(map).toMatch(/if \(!coarse \|\| ownsGestures\.value\) dragging\.enable\(\)/)
  })

  it('keeps the camera where the visitor dropped the point', () => {
    expect(map).toContain('if (!keepCamera) {')
    expect(map).toContain('paddingBottomRight: [20, 20 + barInset()],')
    expect(map).toMatch(/else if \(!keepCamera\) \{\s*map\.setView\(/)
  })
})

describe('map/ControlsLegend', () => {
  const block = (locale: string) => {
    const from = legend.indexOf(`  ${locale}: {`)
    return legend.slice(from, legend.indexOf('\n  },', from))
  }
  const gestures = (text: string, device: string) => {
    const from = text.indexOf(`${device}: {`)
    return [...text.slice(from, text.indexOf('},', from)).matchAll(/^\s+(\w+): \[/gm)].map(
      m => m[1]
    )
  }

  it('says the same gestures in the three languages, for fingers and for a mouse', () => {
    const expected = ['move', 'zoom', 'open', 'drag', 'pick', 'exit']
    for (const locale of ['es', 'en', 'pt']) {
      for (const device of ['touch', 'mouse']) {
        expect(gestures(block(locale), device), `${locale} ${device}`).toEqual(expected)
      }
    }
  })

  it('while a tap is awaited shows only that instruction and the way out', () => {
    expect(legend).toMatch(/<div v-if="picking" class="map-legend__pick" role="status">/)
    expect(legend).toContain('<slot name="pick-actions" />')
    expect(legend).toMatch(/@click="emit\('cancel'\)"/)
  })

  it('folds to a labelled button that says whether it is open', () => {
    expect(legend).toContain(':aria-expanded="open"')
    expect(legend).toContain(':aria-controls="listId"')
  })
})

describe('descuentos: the full-screen map', () => {
  const slot = page.slice(page.indexOf('<template #fullscreen>'), page.indexOf('</LocationsMap>'))

  it('lets the point be dragged and placed', () => {
    const tag = page.slice(page.indexOf('<LocationsMap'), page.indexOf('<template #overlay>'))
    expect(tag).toMatch(/\n\s+user-location-movable\n/)
    expect(page).toContain(':pick-point="pickingPoint"')
    expect(page).toContain('@user-location-move="setSearchPoint"')
    expect(page).toContain('@map-point="onMapPoint"')
  })

  it('writes the controls above the bar, which gains «Punto»', () => {
    const at = (needle: string) => slot.indexOf(needle)
    expect(at('<MapControlsLegend')).toBeGreaterThan(0)
    expect(at('<MapControlsLegend')).toBeLessThan(at('class="fs-bar"'))
    expect(slot).toContain('data-testid="fs-point"')
    expect(slot).toContain(':aria-pressed="pickingPoint"')
    expect(page).toMatch(/\.fs-bar \{\s*display: grid;\s*grid-template-columns: repeat\(4, /)
  })

  it('shows in full screen why the browser’s location failed', () => {
    expect(slot).toMatch(/<v-alert\s+v-if="geoError"/)
  })

  it('stops waiting for a tap when the map is no longer what the visitor sees', () => {
    expect(page).toMatch(/if \(!value\) \{\s*fsSheet\.value = null\s*pickingPoint\.value = false/)
    expect(page).toMatch(/watch\(fsSheet, sheet => \{\s*if \(sheet\) pickingPoint\.value = false/)
  })
})
