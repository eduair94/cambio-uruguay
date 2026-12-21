import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// 19/12/2026, Clarity: en /descuentos-con-tarjeta-uruguay/rubro/heladerias una persona que llegó
// de Google tocó tres veces «N marcas», una «crédito» y diez seguidas «N locales» en las tarjetas
// de «Qué ofrece cada emisor», y se fue. Eran VChip tonales sin acción: parecían botones y no
// llevaban a ningún lado. Ahora es texto, y el enlace lleva al mapa con ese emisor, ese tipo de
// tarjeta y el rubro ya elegidos (bankosMapPath con categoría, probado en bankosCardLinks).

const PAGE = join(
  __dirname,
  '..',
  '..',
  'pages',
  'descuentos-con-tarjeta-uruguay',
  'rubro',
  '[rubro].vue'
)

function emisoresSection(): string {
  const src = readFileSync(PAGE, 'utf8')
  const start = src.indexOf('id="emisores-del-rubro"')
  expect(start, 'la sección de emisores existe').toBeGreaterThan(-1)
  const end = src.indexOf('</section>', start)
  return src.slice(start, end)
}

describe('tarjetas de emisor de la página de rubro', () => {
  it('no muestran fichas sin acción con los conteos', () => {
    const section = emisoresSection()
    // Una ficha sin `:to` en esta sección es justo lo que la gente tocaba sin resultado.
    const chips = section.match(/<VChip\b[^>]*>/g) ?? []
    expect(chips.filter(tag => !/:to=|\bto=/.test(tag))).toEqual([])
  })

  it('llevan al mapa con el emisor, el tipo, el rubro y sólo las marcas de ese texto', () => {
    const section = emisoresSection()
    expect(section).toContain('tierMapLink(group.bankId, tier.kind, tier.text)')
  })
})
