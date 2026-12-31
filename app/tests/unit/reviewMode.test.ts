import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// El modo repaso de la vista rápida (docs/app/MODO_REPASO.md). Lo que se vigila acá son las
// reglas que salieron de la investigación y que un cambio chico podría romper sin que nada falle:
// nunca sólo el gesto (WCAG 2.5.1 y 2.5.7), un gesto por zona, deshacer siempre a mano, y que la
// lista siga mandando.

const APP = join(__dirname, '..', '..')
const read = (file: string) => readFileSync(join(APP, file), 'utf8')
const shell = read('components/directory/QuickView.vue')
const deck = read('components/directory/SwipeDeck.vue')

describe('nunca sólo el gesto', () => {
  it('la ficha corta tiene Ocultar y Guardar con su palabra, no un ícono solo', () => {
    expect(shell).toContain('data-testid="quick-view-hide"')
    expect(shell).toContain('data-testid="quick-view-save"')
    expect(shell).toMatch(/data-testid="quick-view-hide"[\s\S]*?>\{\{ t\('hide'\) \}\}<\/VBtn/)
    expect(shell).toMatch(
      /data-testid="quick-view-save"[\s\S]*?>\{\{ t\(saved \? 'saved' : 'save'\) \}\}/
    )
  })

  it('la carta tiene un botón por cada gesto, y deshacer', () => {
    for (const id of [
      'swipe-deck-hide',
      'swipe-deck-save',
      'swipe-deck-undo',
      'swipe-deck-details',
    ])
      expect(deck, id).toContain(`data-testid="${id}"`)
  })

  it('G y O hacen lo mismo con el teclado', () => {
    expect(shell).toContain("if (key === 'g')")
    expect(shell).toContain("} else if (key === 'o')")
  })
})

describe('un gesto por zona', () => {
  // Desde el 7/12/2026 la ficha corta no pasa de aviso al deslizar: se disparaba al querer bajar y
  // quien no lo sabía veía cambiar el aviso sin entender por qué. Pasar de aviso son los botones
  // Anterior y Siguiente con su palabra; deslizar queda sólo en las cartas, donde es el gesto
  // declarado (https://claude.ai/artifact/BqhFqohKDFN8fbN7zBEmWD).
  it('la ficha corta no pasa de aviso al deslizar; las cartas sí', () => {
    expect(shell).not.toContain('usePointerSwipe')
    expect(shell).not.toContain('startsInHorizontalScroller')
    expect(deck).toContain('swipe')
  })
  it('en el celular Anterior y Siguiente van abajo, con su palabra', () => {
    expect(shell).toMatch(/class="quick-view__nav-btn"[\s\S]*?\{\{ t\('prevShort'\) \}\}/)
    expect(shell).toMatch(/\{\{ t\('nextShort'\) \}\}/)
  })
  it('la carta no deja que la página se mueva de costado', () => {
    expect(deck).toMatch(/\.swipe-deck__card \{[^}]*touch-action: pan-y;/)
  })
})

describe('alquileres, con su vista rápida propia', () => {
  const page = read('components/rentals/Directory.vue')
  it('lista sin ocultos, deshacer y ocultos a la vista', () => {
    expect(page).toContain('useListingReview')
    // La lista sin ocultos, el total y el índice por clave son del composable, no de la página.
    expect(page).toContain('visible: visibleItems, total: quickTotal, index: quickIndex } = review')
    expect(page).not.toContain('LISTING_HIDDEN_PREFIX')
    expect(page).toContain(':last-action="review.lastAction.value"')
    expect(page).toContain('<DirectoryHiddenNotice')
    // Un aviso oculto deja su elemento: la ventana del scroll cuenta uno por aviso.
    expect(page).toMatch(/v-if="hidden\.has\([a-z]+\.key\)" class="d-none"/)
  })
  it('su vista rápida declara su directorio', () => {
    expect(read('components/rentals/QuickView.vue')).toContain('review="alquileres"')
  })
})

describe('los demás catálogos, con las piezas comunes', () => {
  // Cada catálogo pone su lista, su modelo de vista rápida y su tarjeta; lo demás (el aviso abierto,
  // ocultar, guardar, volver a la tarjeta, la vista de cartas) es de useDirectoryReview y de
  // DirectoryReviewQuickView, una sola vez.
  const catalogs = {
    autos: {
      page: 'components/cars/Directory.vue',
      card: 'components/cars/ListingCard.vue',
      quickView: 'components/cars/QuickView.vue',
    },
    ventas: {
      page: 'components/property-sales/Directory.vue',
      card: 'components/property-sales/ListingCard.vue',
      quickView: 'components/property-sales/QuickView.vue',
    },
    terrenos: {
      page: 'components/land/Directory.vue',
      card: 'components/land/ListingCard.vue',
      quickView: 'components/land/QuickView.vue',
    },
    motos: {
      page: 'components/motos/Directory.vue',
      card: 'components/motos/ListingCard.vue',
      quickView: 'components/directory/ReviewDialogs.vue',
    },
    computadoras: {
      page: 'components/computadoras/Results.vue',
      card: 'components/computadoras/ListingCard.vue',
      quickView: 'components/directory/ReviewDialogs.vue',
    },
    'oportunidades de computadoras': {
      page: 'pages/oportunidades-computadoras-usadas-uruguay.vue',
      card: 'components/computadoras/ListingCard.vue',
      quickView: 'components/directory/ReviewDialogs.vue',
    },
    cortadoras: {
      page: 'components/cortacesped/Directory.vue',
      card: 'components/cortacesped/ListingCard.vue',
      quickView: 'components/directory/ReviewDialogs.vue',
    },
    contenedores: {
      page: 'components/contenedores/Directory.vue',
      card: 'components/contenedores/ListingCard.vue',
      quickView: 'components/directory/ReviewDialogs.vue',
    },
    'consolas, tablets y monitores': {
      page: 'components/tecnologia/Directory.vue',
      card: 'components/tecnologia/ListingCard.vue',
      quickView: 'components/directory/ReviewDialogs.vue',
    },
    depositos: {
      page: 'components/depositos/Directory.vue',
      card: 'components/depositos/ListingCard.vue',
      quickView: 'components/directory/ReviewDialogs.vue',
    },
    repuestos: {
      page: 'components/repuestos/Directory.vue',
      card: 'components/repuestos/ListingCard.vue',
      quickView: 'components/directory/ReviewDialogs.vue',
    },
    'locales para comida': {
      page: 'components/negocioLocales/Results.vue',
      card: 'components/negocioLocales/Card.vue',
      quickView: 'components/negocioLocales/QuickView.vue',
    },
    // Una grilla para cuatro páginas: equipar (y su categoría), monopatines y bicicletas.
    'equipar, monopatines y bicicletas': {
      page: 'components/equipar/Directorio.vue',
      card: 'components/equipar/ListingCard.vue',
      quickView: 'components/directory/ReviewDialogs.vue',
    },
  }
  it.each(Object.entries(catalogs))('%s: ocultos fuera de la lista y a la vista', (_, files) => {
    const page = read(files.page)
    expect(page).toMatch(/use(Directory|Computer|Premises)Review/)
    expect(page).not.toContain('LISTING_HIDDEN_PREFIX')
    expect(page).toContain('<DirectoryHiddenNotice')
    expect(page).toMatch(/v-if="review\.hidden\.has\([a-zA-Z.]+\)" class="d-none"/)
    // Terrenos además recuerda qué foto del carrusel se tocó, y abre el mismo aviso.
    expect(page).toMatch(
      /@quick-view="(review\.open\([a-zA-Z.]+\)|photo => openAdvert\([a-zA-Z.]+, photo\))"/
    )
    if (page.includes('openAdvert(')) {
      expect(page).toMatch(
        /function openAdvert\(key: string, photo: number\) \{[^}]*review\.open\(key\)/
      )
    }
    // Cuántos avisos hay antes del primero cargado lo sabe el scroll, no cada página.
    expect(page).not.toContain('feedOffset')
  })
  it.each(Object.entries(catalogs))('%s: la foto abre la vista rápida', (_, files) => {
    expect(read(files.card)).toMatch(/emit\('quick-view'(, 0)?\)/)
  })
  it.each(Object.entries(catalogs))('%s: la vista rápida es la común', (_, files) => {
    expect(read(files.quickView)).toContain('DirectoryReviewQuickView')
  })
  it('la vista rápida común declara el directorio de cada catálogo (Ocultar, Guardar, cartas)', () => {
    expect(read('components/directory/ReviewQuickView.vue')).toContain(':review="review.feed"')
  })
})

describe('una pieza por cosa', () => {
  // Las tres listas cortas de avisos (favoritos de alquileres, autos guardados, ocultos) dibujan la
  // misma fila: un arreglo en una sola parte.
  it.each([
    'components/rentals/SavedPanel.vue',
    'components/directory/SavedPanel.vue',
    'components/directory/HiddenNotice.vue',
  ])('%s usa DirectoryListingRow', file => {
    const source = read(file)
    expect(source).toContain('<DirectoryListingRow')
    expect(source).not.toMatch(/<img\b/)
  })
})

describe('deshacer sin tapar nada', () => {
  // Un aviso flotante abajo tapaba Ocultar/Guardar (y los botones de las cartas) por cada aviso
  // oculto; arriba, el encabezado. Deshacer vive dentro de la vista rápida.
  it('la vista rápida dice qué se ocultó y lo deshace ahí', () => {
    expect(shell).toContain('data-testid="quick-view-undo-notice"')
    expect(shell).toMatch(/data-testid="quick-view-undo"[\s\S]*?@click="emit\('undo'\)"/)
  })
  it('el composable no abre un aviso flotante ni traduce (un useI18n local más se ignoraría)', () => {
    const composable = read('composables/useListingReview.ts')
    expect(composable).not.toContain('useUndo(')
    expect(composable).not.toContain('useI18n(')
  })
})
