import { describe, expect, it } from 'vitest'
import { staleLocalCandidate, staleLocalRedirect } from '../../server/utils/bankosStaleLocal'

const lookup = {
  hasLocation: (id: string) => id === 'farmaciasanroque-021',
  brandSlug: (brandId: string) => (brandId === 'farmaciasanroque' ? 'farmacia-san-roque' : null),
}

describe('staleLocalRedirect', () => {
  it('sends a local that left the catalog to its brand page', () => {
    expect(
      staleLocalRedirect('/descuentos-con-tarjeta-uruguay/local/farmaciasanroque-099', lookup)
    ).toBe('/descuentos-con-tarjeta-uruguay/marca/farmacia-san-roque')
    expect(
      staleLocalRedirect('/pt/descuentos-con-tarjeta-uruguay/local/farmaciasanroque-099/', lookup)
    ).toBe('/pt/descuentos-con-tarjeta-uruguay/marca/farmacia-san-roque')
  })

  it('leaves a live local, an unknown brand and a Tengui id alone', () => {
    expect(
      staleLocalRedirect('/descuentos-con-tarjeta-uruguay/local/farmaciasanroque-021', lookup)
    ).toBeNull()
    expect(staleLocalRedirect('/descuentos-con-tarjeta-uruguay/local/otra-001', lookup)).toBeNull()
    expect(
      staleLocalRedirect('/descuentos-con-tarjeta-uruguay/local/kingui-1xp7s72170cl87', lookup)
    ).toBeNull()
  })

  it('only matches local page paths', () => {
    expect(
      staleLocalCandidate('/descuentos-con-tarjeta-uruguay/marca/farmaciasanroque-1')
    ).toBeNull()
    expect(staleLocalCandidate('/descuentos-con-tarjeta-uruguay/local/a-1/extra')).toBeNull()
    expect(staleLocalCandidate('/descuentos-con-tarjeta-uruguay/local/%E0%A4%A')).toBeNull()
    expect(staleLocalCandidate('/fr/descuentos-con-tarjeta-uruguay/local/a-1')).toEqual({
      prefix: '/fr',
      id: 'a-1',
    })
  })
})
