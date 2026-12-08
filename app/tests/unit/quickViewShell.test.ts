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
      'compactThumbs: true',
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

  it('avisa a la lista antes de ir a la ficha y después de cerrarse', () => {
    expect(shell).toContain('@click="emit(\'detail\')"')
    expect(shell).toContain("emit('closed')")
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
      for (const state of ['sold', 'reserved', 'paused']) expect(block).toContain(`${state}:`)
    expect(shell).toContain("{ type: 'warning', text: t(`facebookGone.")
  })
})

describe('la vista rápida de alquileres se carga aparte', () => {
  const page = read('pages/alquileres-uruguay.vue')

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
      'pages/alquileres-uruguay.vue',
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
