import { describe, expect, it } from 'vitest'
import {
  ANTOJO_PLACEMENTS,
  ANTOJO_RUBROS,
  CONLATUYA_HREF,
  antojoHref,
} from '../../utils/ownSitePromos'
import { categoryPageSlugs } from '../../utils/bankosPages'

describe('own-site promos', () => {
  it('keeps the Con la tuya link the banner always had', () => {
    expect(CONLATUYA_HREF).toBe(
      'https://conlatuya.checkleaked.cc/?utm_source=cambio-uruguay&utm_medium=banner&utm_campaign=conlatuya&utm_content=home-after-rates'
    )
  })

  it('sends each Antojo placement to its page with the showing page as utm_content', () => {
    expect(antojoHref('supermercado', 'precios-de-supermercado')).toBe(
      'https://antojo.cambio-uruguay.com/?utm_source=cambio-uruguay&utm_medium=banner&utm_campaign=antojo&utm_content=precios-de-supermercado'
    )
    expect(antojoHref('restaurantes', 'descuentos-restaurantes')).toMatch(
      /^https:\/\/antojo\.cambio-uruguay\.com\/restaurantes\?utm_source=cambio-uruguay&/
    )
  })

  it('names only rubros that exist, each with a placement that has copy', () => {
    const slugs = categoryPageSlugs()
    for (const [rubro, placement] of Object.entries(ANTOJO_RUBROS)) {
      expect(slugs).toContain(rubro)
      expect(ANTOJO_PLACEMENTS[placement].title).toBeTruthy()
    }
  })
})
