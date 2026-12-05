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
  it('deslizar pasa de aviso sólo si empezó en el texto, nunca en la foto', () => {
    expect(shell).toContain('bodyEl.value?.contains(target)')
    expect(shell).toContain('startsInHorizontalScroller(target, bodyEl.value)')
  })
  it('el texto conserva el scroll vertical del navegador', () => {
    expect(shell).toMatch(/\.quick-view--compact \.quick-view__body \{\s*touch-action: pan-y;/)
  })
  it('la carta no deja que la página se mueva de costado', () => {
    expect(deck).toMatch(/\.swipe-deck__card \{[^}]*touch-action: pan-y;/)
  })
})

describe('las dos páginas lo usan igual', () => {
  const pages = {
    alquileres: read('pages/alquileres-uruguay.vue'),
    autos: read('pages/autos-usados-uruguay/index.vue'),
  }
  it.each(Object.entries(pages))(
    '%s: lista sin ocultos, deshacer y ocultos a la vista',
    (_, page) => {
      expect(page).toContain('useListingReview')
      // La lista sin ocultos, el total y el índice por clave son del composable, no de cada página.
      expect(page).toContain(
        'visible: visibleItems, total: quickTotal, index: quickIndex } = review'
      )
      expect(page).not.toContain('LISTING_HIDDEN_PREFIX')
      expect(page).toContain(':last-action="review.lastAction.value"')
      expect(page).toContain('<DirectoryHiddenNotice')
      // Un aviso oculto deja su elemento: la ventana del scroll cuenta uno por aviso.
      expect(page).toMatch(/v-if="hidden\.has\([a-z]+\.key\)" class="d-none"/)
    }
  )
  it('cada vista rápida declara su directorio', () => {
    expect(read('components/rentals/QuickView.vue')).toContain('review="alquileres"')
    expect(read('components/cars/QuickView.vue')).toContain('review="autos"')
  })
})

describe('una pieza por cosa', () => {
  // Las tres listas cortas de avisos (favoritos de alquileres, autos guardados, ocultos) dibujan la
  // misma fila: un arreglo en una sola parte.
  it.each([
    'components/rentals/SavedPanel.vue',
    'components/cars/SavedPanel.vue',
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
