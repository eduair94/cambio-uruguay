// Etiquetas que la gente tocaba y no hacían nada (Clarity, 19–22/12/2026): las tarjetas de tipo de
// /equipar-casa-uruguay/<categoria> y el rubro en la ficha de un local de descuentos.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { categoryPageForCategory } from '../../utils/bankosPages'
import { equiparProductosFiltered, equiparProductosNormalize } from '../../utils/equiparProductos'

const read = (...path: string[]) => readFileSync(join(__dirname, '..', '..', ...path), 'utf8')

describe('tarjetas de tipo de equipar', () => {
  const page = read('pages', 'equipar-casa-uruguay', '[categoria].vue')
  const bands = read('components', 'equipar', 'VariantBands.vue')

  it('la página les pasa el directorio filtrado por tipo', () => {
    expect(page).toContain(':link-for="variantListings"')
    expect(page).toMatch(
      /path: equiparProductoPath\(slug\.value\),\s*query: \{ variante: item\.variant/
    )
  })

  it('la tarjeta abre los avisos y «Ver usados» los usados, sin que un buscador recorra filtros', () => {
    expect(bands).toContain(':to="linkFor(item)"')
    expect(bands).toContain(`:to="linkFor(item, 'usado')"`)
    expect(bands.match(/rel="nofollow"/g)).toHaveLength(2)
  })

  it('los parámetros que arma el enlace son los que el directorio lee', () => {
    const query = equiparProductosNormalize({
      categoria: 'cocina',
      variante: 'cocina4',
      condicion: 'usado',
    })
    expect(query).toMatchObject({ variante: 'cocina4', condicion: 'usado' })
    expect(equiparProductosFiltered(query, ['categoria'])).toBe(true)
  })
})

describe('rubro y etiquetas en la ficha de un comercio', () => {
  it('el chip lleva a la página del rubro', () => {
    const page = read('pages', 'descuentos-con-tarjeta-uruguay', 'local', '[local].vue')
    expect(page).toMatch(/v-for="cat in categoryChips"\s*:key="cat\.label"\s*:to="cat\.to"/)
    expect(categoryPageForCategory('Hogar')?.slug).toBe('hogar')
  })

  it('cada etiqueta abre el mapa con esa búsqueda, sin que un buscador la recorra', () => {
    const about = read('components', 'bankos', 'BrandDetailAbout.vue')
    expect(about).toMatch(
      /:to="localePath\(\{ path: BANKOS_HUB_PATH, query: \{ q: tag \} \}\)"\s*rel="nofollow"/
    )
  })
})
