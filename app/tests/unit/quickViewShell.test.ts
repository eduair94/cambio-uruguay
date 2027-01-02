import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// La vista rápida (components/directory/QuickView.vue) la comparten autos y alquileres. Lo que
// alquileres necesitó se sumó como opciones: sin pasarlas, la de autos tiene que seguir igual. Y
// la de alquileres se carga aparte, lo que le pone una condición a lo que importa.

const APP = join(__dirname, '..', '..')
const read = (file: string) => readFileSync(join(APP, file), 'utf8')
const shell = read('components/directory/QuickView.vue')
const viewer = read('components/directory/PhotoViewer.vue')

describe('la cáscara de la vista rápida', () => {
  it('sin opciones nuevas es la de autos: ícono, descarga, miniaturas y rel de siempre', () => {
    for (const fallback of [
      "noPhotoIcon: 'mdi-car-outline'",
      'downloadable: true',
      'startPhoto: null',
      'pictureTotal: null',
      "externalRel: 'noopener nofollow'",
      "compareIcon: 'mdi-trending-down'",
      "externalIcon: 'never'",
    ])
      expect(shell, fallback).toContain(fallback)
    expect(viewer).toContain('{ credits: () => [], downloadable: true }')
  })

  it('Atrás la cierra a ella y al visor de fotos, con el de Vuetify apagado', () => {
    for (const source of [shell, viewer]) {
      expect(source).toContain(
        "useOverlayHistory(() => props.open, { close: () => emit('update:open', false) })"
      )
      expect(source).toContain(':close-on-back="false"')
    }
  })

  it('los avisos con los que se compara se abren desde la propia línea de comparación', () => {
    const line = shell.indexOf('<DirectoryComparablesButton :source="comparables" />')
    expect(line).toBeGreaterThan(shell.indexOf('v-if="compare"'))
    // Sin muestra guardada no hay botón: ningún otro directorio cambia.
    expect(shell).toContain('v-if="comparables"')
    expect(shell).toContain('comparables: null')
  })

  it('avisa a la lista antes de ir a la ficha y después de cerrarse', () => {
    expect(shell).toContain('@click="emit(\'detail\')"')
    expect(shell).toContain("emit('closed')")
  })
})

// 22/12/2026: en el teléfono el precio quedaba tapado por el pie y el popup parpadeaba al abrir.
describe('en el teléfono el precio se ve al abrir y nada lo corre', () => {
  const gallery = read('components/directory/Gallery.vue')
  const order = (...pieces: string[]) => pieces.map(piece => shell.indexOf(piece))

  it('lo que llega después de abrir va debajo del precio, nunca arriba', () => {
    const places = order(
      '<h2 :id="titleId"',
      'data-testid="quick-view-price"',
      'v-for="notice in shownNotices"',
      '<slot name="lead" />',
      '<slot name="contact" />',
      'class="quick-view__seller"'
    )
    expect(places.every(place => place > 0)).toBe(true)
    expect(places).toEqual([...places].sort((a, b) => a - b))
  })

  it('la foto cede alto antes que el precio, y no hay tira de miniaturas que lo empuje', () => {
    expect(shell).toContain('--gallery-height: clamp(160px, 100cqh - 184px, 75cqw)')
    expect(shell).toContain('container-type: size')
    expect(shell).toContain(':thumbs="!compact"')
    expect(gallery).toContain('height: var(--gallery-height, auto)')
  })

  it('abre de una vez: sin velo gris ni fundido sobre la lista', () => {
    expect(shell).toContain(':scrim="!compact"')
    // Tampoco en escritorio: en una PC lenta el cuadro quedaba 16 px abajo hasta terminar de dibujarse.
    expect(shell).toContain(':transition="false"')
    expect(shell).not.toContain('translateY')
  })

  it('en autos, lo que se pide aparte va debajo de lo que ya vino con la lista', () => {
    const cars = read('components/cars/QuickView.vue')
    const at = (tag: string) => cars.indexOf(`<${tag}`)
    const ready = ['CarsNewPrice', 'CarsMonthlyCost', 'CarsSafety', 'CarsConsumption'].map(at)
    const late = [
      'CarsParts ',
      'CarsDealerOfferSummary',
      'CarsPartsForSale',
      'CarsDimensions',
      'CarsModelFacts',
    ].map(at)
    expect([...ready, ...late].every(place => place > 0)).toBe(true)
    expect(Math.max(...ready)).toBeLessThan(Math.min(...late))
  })

  it('una foto que cambia por su copia mejor no se desmonta', () => {
    expect(gallery).toContain(
      '<VWindowItem v-for="(url, position) in pictures" :key="position" :value="position">'
    )
    expect(gallery).toContain(":decoding=\"position === current && !priority ? 'sync' : 'async'\"")
  })
})

// 24/12/2026: un aviso de Facebook abre con una foto y las demás llegan después. En escritorio el
// popup crecía al aparecer la tira, se volvía a centrar y movía los botones.
describe('en escritorio el popup no cambia de tamaño cuando llegan las miniaturas', () => {
  const gallery = read('components/directory/Gallery.vue')

  it('su alto es fijo, no el de su contenido', () => {
    expect(shell).toMatch(/^ {2}height: min\(880px, calc\(100dvh - 48px\)\);$/m)
    expect(shell).not.toContain('max-height: min(880px')
  })

  it('la tira tiene su lugar desde el principio, haya una foto o veinte', () => {
    expect(shell).toMatch(/:thumbs="!compact"\s+reserve-strip/)
    expect(gallery).toContain('v-if="showThumbs || stripReserved"')
    expect(gallery).toContain('min-height: calc(var(--gallery-thumb, 72px) * 0.75 + 24px)')
  })
})

describe('el cartel de un aviso de Facebook que ya no está a la venta', () => {
  // Lo lee de la ficha del aviso (utils/facebookItem.ts): vendido, reservado o pausado no son lo
  // mismo para quien lo estaba mirando, y el cartel es de aviso (amarillo), nunca de peligro.
  it('nombra el motivo, en los tres idiomas de la cáscara', () => {
    expect(shell).toContain("t(`facebookGone.${item.state ?? 'paused'}`)")
    const blocks = [...shell.matchAll(/facebookGone: \{([^}]*)\}/g)].map(match => match[1]!)
    expect(blocks).toHaveLength(3)
    for (const block of blocks)
      for (const state of ['sold', 'reserved', 'paused', 'removed'])
        expect(block).toContain(`${state}:`)
    expect(shell).toContain("{ type: 'warning', text: t(`facebookGone.")
  })
})

describe('la vista rápida de alquileres se carga aparte', () => {
  const page = read('components/rentals/Directory.vue')

  it('la página la monta como componente Lazy, recién cuando alguien la abre', () => {
    expect(page).toContain('<LazyRentalsQuickView')
    expect(page).toMatch(/<LazyRentalsQuickView\s+v-if="quickViewUsed"/)
    expect(page).not.toMatch(/<RentalsQuickView\b/)
    expect(page).not.toMatch(/import [^\n]*rentals\/QuickView\.vue/)
  })

  // Pasó en la revisión del 4/12/2026: guardaba la POSICIÓN del aviso abierto, y un reporte con el
  // filtro en «ocultar» sacaba la tarjeta de la lista y el popup pasaba a mostrar el aviso
  // siguiente, con su corazón y su reporte, sin avisar.
  it('guarda qué aviso está abierto por su clave, y lo cierra si sale de la lista', () => {
    expect(page).toContain('const quickKey = ref<string | null>(null)')
    expect(page).not.toMatch(/const quickIndex = ref</)
    // El índice por clave y el cierre viven en el composable del modo repaso, que comparte autos.
    expect(page).toContain('current: quickKey,')
    expect(read('composables/useListingReview.ts')).toContain(
      'if (current.value !== null && !isVisible(current.value)) current.value = null'
    )
  })

  // Un módulo que importan la página (de forma estática) y un chunk suyo que se carga después, y
  // nadie más, queda dentro del chunk de la página y le saca su entrada del manifiesto: la página
  // sale sin su CSS (modules/catalogue-prefetch/README.md, «A chunk without a facade»).
  it('lo que es sólo suyo no lo importa nada más de la página', () => {
    const own = /rentalQuickView['"]|<RentalsOfferList\b|rentals\/OfferList/
    // Lo que la página de la lista puede llegar a importar: sus componentes y los compartidos de
    // inmuebles, sus composables y sus utilidades.
    const files = (dir: string, only = /\.(?:vue|ts)$/): string[] =>
      readdirSync(join(APP, dir), { withFileTypes: true }).flatMap(entry => {
        const path = `${dir}/${entry.name}`
        if (entry.isDirectory()) return files(path, only)
        return only.test(entry.name) ? [path] : []
      })
    const candidates = [
      'components/rentals/Directory.vue',
      ...files('components/rentals'),
      ...files('components/property'),
      ...files('composables'),
      ...files('utils', /^(?:rental|property|photo|listing)[^/]*\.ts$/),
    ]
    expect(candidates.length).toBeGreaterThan(60)
    expect(candidates.filter(file => own.test(read(file)))).toEqual([
      'components/rentals/QuickView.vue',
    ])
  })

  // Pasó el 4/12/2026: la regla del precio por m² vivía en un módulo que sólo importaban la tarjeta
  // de la lista y la vista rápida, y la página perdió su chunk. La regla está en utils/rentals.ts,
  // que comparten todas las páginas de alquileres; utils/rentalPricePerM2.ts queda para el servidor.
  it('lo que corre en el navegador no importa utils/rentalPricePerM2', () => {
    const files = (dir: string): string[] =>
      readdirSync(join(APP, dir), { withFileTypes: true }).flatMap(entry => {
        const path = `${dir}/${entry.name}`
        if (entry.isDirectory()) return files(path)
        return /\.(?:vue|ts)$/.test(entry.name) ? [path] : []
      })
    const client = [
      ...files('pages'),
      ...files('components'),
      ...files('composables'),
      'utils/rentalQuickView.ts',
    ]
    expect(client.filter(file => /from ['"][^'"]*rentalPricePerM2['"]/.test(read(file)))).toEqual(
      []
    )
  })
})
