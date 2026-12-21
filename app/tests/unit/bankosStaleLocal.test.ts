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

  it('reads brands whose id carries the signs of their name', () => {
    const signed = {
      hasLocation: () => false,
      brandSlug: (brandId: string) =>
        ({ 'pet+': 'pet-plus', 'guapa!': 'guapa', farmaciaasociacionespañola: 'fae' })[brandId] ??
        null,
    }
    expect(staleLocalRedirect('/descuentos-con-tarjeta-uruguay/local/pet%2B-009', signed)).toBe(
      '/descuentos-con-tarjeta-uruguay/marca/pet-plus'
    )
    expect(staleLocalRedirect('/descuentos-con-tarjeta-uruguay/local/guapa!-004', signed)).toBe(
      '/descuentos-con-tarjeta-uruguay/marca/guapa'
    )
    expect(
      staleLocalRedirect(
        '/descuentos-con-tarjeta-uruguay/local/farmaciaasociacionespa%C3%B1ola-002',
        signed
      )
    ).toBe('/descuentos-con-tarjeta-uruguay/marca/fae')
    // Lo que no puede ser un id sigue fuera: una barra codificada o un espacio.
    expect(staleLocalCandidate('/descuentos-con-tarjeta-uruguay/local/a%2Fb-001')).toBeNull()
    expect(staleLocalCandidate('/descuentos-con-tarjeta-uruguay/local/a%20b-001')).toBeNull()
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
