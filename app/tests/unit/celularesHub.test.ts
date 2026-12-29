// /celulares-uruguay en el teléfono (medido el 19/11/2026 a 390 px):
//
// La grilla de modelos era `minmax(200px, 1fr)`: a ~358 px de contenido entraba UNA columna,
//    89 tarjetas apiladas, un documento de 53.392 px (63 pantallas) y ningún celular en la primera
//    pantalla. Con `minmax(min(150px, 100%), 1fr)` entran dos columnas desde 316 px de contenido
//    (390 px de ancho); a 320 px queda una, y el `min(…, 100%)` evita el desborde en un
//    contenedor de menos de 150 px.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const src = readFileSync(
  join(__dirname, '..', '..', 'components', 'phones', 'Directory.vue'),
  'utf8'
)
const style = src.match(/<style scoped>([\s\S]*?)<\/style>/)?.[1] ?? ''

/** The declarations of one CSS rule of the page's scoped style. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return style.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
}

describe('/celulares-uruguay: grilla de modelos', () => {
  it('dos columnas en el teléfono: minmax(min(150px, 100%), 1fr)', () => {
    const grid = rule('.phone-grid')
    expect(grid).toMatch(
      /grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(min\(150px,\s*100%\),\s*1fr\)\)/
    )
    expect(grid).not.toMatch(/minmax\(200px/)
  })

  it('la unidad intermedia sigue ocupando la fila entera', () => {
    expect(rule('.phone-grid__ad')).toMatch(/grid-column:\s*1\s*\/\s*-1/)
  })

  it('un nombre de modelo largo parte la línea en vez de salirse de una tarjeta de 150 px', () => {
    expect(rule('.phone-card__name')).toMatch(/overflow-wrap:\s*anywhere/)
  })
})
