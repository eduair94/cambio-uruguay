import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// 20/12/2026, Clarity: en /descuentos-con-tarjeta-uruguay/bbva una persona tocó «N locales» en
// una tarjeta de «Cuánto es el descuento» y no pasó nada. Eran los mismos VChip tonales sin
// acción que #896 sacó de las páginas de rubro (bankosRubroTierLinks.test.ts): parecían botones
// y no llevaban a ningún lado. Ahora es texto, y el enlace abre el mapa con ese emisor y ese tipo
// de tarjeta ya elegidos (bankosMapPath, probado en bankosCardLinks).

const PAGE = join(__dirname, '..', '..', 'pages', 'descuentos-con-tarjeta-uruguay', '[banco].vue')

function descuentoSection(): string {
  const src = readFileSync(PAGE, 'utf8')
  const start = src.indexOf('id="cuanto-es-el-descuento"')
  expect(start, 'la sección «Cuánto es el descuento» existe').toBeGreaterThan(-1)
  const end = src.indexOf('</section>', start)
  return src.slice(start, end)
}

describe('tarjetas de descuento de la página de cada banco', () => {
  it('no muestran fichas sin acción con los conteos', () => {
    const section = descuentoSection()
    const chips = section.match(/<VChip\b[^>]*>/g) ?? []
    expect(chips.filter(tag => !/:to=|\bto=/.test(tag))).toEqual([])
  })

  it('llevan al mapa con el emisor, el tipo de tarjeta y sólo las marcas de ese texto', () => {
    const section = descuentoSection()
    expect(section).toContain('tierMapLink(group.kind, entry.tier.text)')
    const src = readFileSync(PAGE, 'utf8')
    expect(src).toMatch(/bankosMapPath\(bankId, kind, undefined, text\)/)
  })
})
