import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { favoriteButtonLabel, favoritesInView } from '~/utils/bankos'

// «Mis favoritos (2)» con un solo comercio a la vista y nada que dijera por qué (21/12/2026): el
// otro era de una tarjeta sin marcar o de un local que el catálogo ya no trae.
describe('favoritesInView', () => {
  const rows = [{ locationId: 'a-001' }, { locationId: 'b-002' }, { locationId: 'c-003' }]

  it('cuenta los favoritos con fila y los que faltan', () => {
    expect(favoritesInView(['a-001', 'zz-999'], rows)).toEqual({ shown: 1, missing: 1 })
    expect(favoritesInView(['a-001', 'c-003'], rows)).toEqual({ shown: 2, missing: 0 })
    expect(favoritesInView([], rows)).toEqual({ shown: 0, missing: 0 })
  })

  it('sin filas, todos faltan; una fila repetida no cuenta dos veces', () => {
    expect(favoritesInView(['a-001', 'b-002'], [])).toEqual({ shown: 0, missing: 2 })
    expect(favoritesInView(['a-001'], [...rows, { locationId: 'a-001' }])).toEqual({
      shown: 1,
      missing: 0,
    })
  })

  it('el chip del mapa cuenta lo que se puede ver y dice cuántos faltan', () => {
    const page = readFileSync(
      fileURLToPath(
        new URL('../../pages/descuentos-con-tarjeta-uruguay/index.vue', import.meta.url)
      ),
      'utf8'
    )
    expect(page).not.toContain('Mis favoritos ({{ favoritesStore.favorites.length }})')
    expect(page).toContain('favoriteCounts.shown')
    // Mientras carga no muestra un número que después cambia («(2)» → «(1)»).
    expect(page).not.toContain('pending ? favoritesStore.favorites.length')
    expect(page).toContain('<template v-if="!pending"> ({{ favoriteCounts.shown }})</template>')
    expect(page).toContain('data-testid="bankos-favorites-missing"')
  })
})

describe('favoriteButtonLabel: el nombre de la estrella', () => {
  it('fijo (el estado lo dice aria-pressed) y con el lugar para distinguir sucursales', () => {
    expect(favoriteButtonLabel('Farmacia San Roque', 'Av. Brasil 2500, Montevideo')).toBe(
      'Favorito: Farmacia San Roque, Av. Brasil 2500, Montevideo'
    )
    expect(favoriteButtonLabel('Farmacia San Roque', '')).toBe('Favorito: Farmacia San Roque')
  })
})
