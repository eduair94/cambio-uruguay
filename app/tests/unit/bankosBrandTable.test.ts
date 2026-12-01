import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  brandDescription,
  countByCategory,
  filterBrandRows,
  normalizeText,
  ratingLabel,
  readKind,
  readText,
  rowsPerPage,
  type BrandTableRow,
} from '../../utils/bankosBrandTable'

const row = (over: Partial<BrandTableRow>): BrandTableRow => ({
  brandId: 'x',
  name: 'X',
  categories: ['Restaurantes'],
  locations: 1,
  offers: [{ bankId: 'itau', credit: 0, debit: -1, days: null }],
  pageSlug: null,
  ...over,
})

const ROWS: BrandTableRow[] = [
  row({
    brandId: 'rudy',
    name: 'Rudy Burgers',
    keywords: ['hamburguesa', 'papas fritas'],
    locations: 6,
    offers: [
      { bankId: 'itau', credit: 0, debit: 1, days: null },
      { bankId: 'brou', credit: 2, debit: -1, days: [5, 6, 7] },
    ],
  }),
  row({
    brandId: 'sanroque',
    name: 'Farmacia San Roque',
    categories: ['Farmacias'],
    summary: 'Cadena de farmacias con perfumería y cuidado personal.',
    locations: 45,
  }),
  row({
    brandId: 'volar',
    name: 'Café Volar',
    categories: ['Restaurantes', 'Cafeterías'],
    locations: 2,
    offers: [{ bankId: 'itau', credit: -1, debit: 3, days: null }],
  }),
]

describe('filtros de la tabla de marcas con descuento', () => {
  it('busca en el nombre, el resumen y las palabras clave, sin tildes', () => {
    expect(filterBrandRows(ROWS, { q: 'hamburguesa' }).map(r => r.brandId)).toEqual(['rudy'])
    expect(filterBrandRows(ROWS, { q: 'perfumeria' }).map(r => r.brandId)).toEqual(['sanroque'])
    expect(filterBrandRows(ROWS, { q: 'cafe' }).map(r => r.brandId)).toEqual(['volar'])
    // Cada palabra en algún lado, no la frase.
    expect(filterBrandRows(ROWS, { q: 'burgers papas' }).map(r => r.brandId)).toEqual(['rudy'])
    expect(filterBrandRows(ROWS, { q: '   ' })).toHaveLength(3)
  })

  it('el rubro es la primera categoría de la marca, como en la lista de antes', () => {
    expect(filterBrandRows(ROWS, { rubro: 'Restaurantes' }).map(r => r.brandId)).toEqual([
      'rudy',
      'volar',
    ])
    expect(filterBrandRows(ROWS, { rubro: 'Cafeterías' })).toEqual([])
  })

  it('crédito, débito y ambos miran las ofertas (del emisor elegido, si lo hay)', () => {
    const ids = (tipo: 'credito' | 'debito' | 'ambos', emisor?: string) =>
      filterBrandRows(ROWS, { tipo, emisor }).map(r => r.brandId)
    expect(ids('credito')).toEqual(['rudy', 'sanroque'])
    expect(ids('debito')).toEqual(['rudy', 'volar'])
    expect(ids('ambos')).toEqual(['rudy'])
    // Con BROU, Rudy no tiene débito: el débito era de Itaú.
    expect(ids('ambos', 'brou')).toEqual([])
    expect(filterBrandRows(ROWS, { emisor: 'brou' }).map(r => r.brandId)).toEqual(['rudy'])
  })

  it('cuenta los rubros de mayor a menor', () => {
    expect(countByCategory(ROWS)).toEqual([
      { category: 'Restaurantes', label: 'Restaurantes', count: 2 },
      { category: 'Farmacias', label: 'Farmacias', count: 1 },
    ])
  })

  it('la query sólo acepta valores válidos', () => {
    expect(readKind('debito')).toBe('debito')
    expect(readKind(['ambos'])).toBe('ambos')
    expect(readKind('todo')).toBeNull()
    expect(readText(undefined)).toBe('')
    expect(readText(' pizza ')).toBe('pizza')
    expect(readText('x'.repeat(200))).toHaveLength(80)
  })

  it('todas las filas en una página hasta 60; de a 25 desde ahí', () => {
    expect(rowsPerPage(60)).toBe(-1)
    expect(rowsPerPage(61)).toBe(25)
  })

  it('normaliza tildes y mayúsculas', () => {
    expect(normalizeText(' Ñandú CAFÉ ')).toBe('nandu cafe')
  })
})

describe('qué es el comercio', () => {
  it('en la página de un emisor: el rubro, el resumen y la calificación', () => {
    expect(brandDescription({ ...ROWS[1]!, rating: 4.62 })).toBe(
      'Farmacias · Cadena de farmacias con perfumería y cuidado personal. · ★ 4,6'
    )
  })

  it('sin resumen, el rubro y hasta cuatro etiquetas (las de la ficha primero, sin repetir)', () => {
    expect(
      brandDescription(
        row({ tags: ['chivito', 'Milanesa'], keywords: ['milanesa', 'pizza', 'faina', 'x'] })
      )
    ).toBe('Restaurantes · chivito, Milanesa, pizza, faina')
    expect(brandDescription(row({}))).toBe('Restaurantes')
  })

  it('en la página de un rubro no repite ese rubro en cada fila', () => {
    expect(brandDescription(ROWS[2]!, c => c, 'Restaurantes')).toBe('Cafeterías')
    expect(brandDescription(ROWS[0]!, c => c, 'Restaurantes')).toBe('hamburguesa, papas fritas')
    expect(brandDescription(row({ summary: 'Parrilla.' }), c => c, 'Restaurantes')).toBe(
      'Parrilla.'
    )
    expect(brandDescription(row({}), c => c, 'Restaurantes')).toBe('')
  })

  it('las etiquetas también se buscan', () => {
    expect(filterBrandRows([row({ tags: ['Hamburguesas'] })], { q: 'hamburguesa' })).toHaveLength(1)
  })

  it('sin calificación no inventa una', () => {
    expect(ratingLabel(0)).toBe('')
    expect(ratingLabel(null)).toBe('')
    expect(ratingLabel(5)).toBe('★ 5,0')
  })
})

describe('las páginas de emisor y de rubro usan la tabla', () => {
  const APP = join(__dirname, '..', '..')
  const read = (...parts: string[]) => readFileSync(join(APP, ...parts), 'utf8')

  it.each([
    ['pages', 'descuentos-con-tarjeta-uruguay', '[banco].vue'],
    ['pages', 'descuentos-con-tarjeta-uruguay', 'rubro', '[rubro].vue'],
  ])('%s/%s/%s', (...parts) => {
    const source = read(...parts)
    expect(source).toMatch(/<BrandDiscountTable\b/)
    // La lista larga de antes no vuelve.
    expect(source).not.toMatch(/class="brand-list"/)
  })

  it('la tabla se apila en el teléfono, nombra su columna título y conserva los enlaces', () => {
    const source = read('components', 'bankos', 'BrandDiscountTable.vue')
    expect(source).not.toMatch(/:mobile=/)
    expect(source).toMatch(/cellProps: \{ class: 'cu-cell-title' \}/)
    expect(source).toMatch(/\/descuentos-con-tarjeta-uruguay\/marca\/\$\{item\.pageSlug\}/)
    expect(source).toMatch(/\/descuentos-con-tarjeta-uruguay\/rubro\/\$\{catPage\.slug\}/)
    expect(source).toMatch(/Limpiar filtros/)
    expect(source).not.toMatch(/<(select|input|button)\b/)
  })
})
