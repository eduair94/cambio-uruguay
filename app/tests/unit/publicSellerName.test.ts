import { describe, expect, it } from 'vitest'
import { publicSellerName } from '../../utils/propertyAdvertiser'
import { rentalAdvertiserLine } from '../../utils/rentals'
import { rentalMessages } from '../../utils/rentalMessages'

const es = (key: string, values?: Record<string, unknown>) =>
  String((rentalMessages.es as Record<string, string>)[key] ?? key).replace(
    /\{(\w+)\}/g,
    (_, name) => String(values?.[name] ?? '')
  )

describe('publicSellerName', () => {
  it('never publishes the personal profile name of a Facebook Marketplace poster', () => {
    const row = { source: 'facebook', sellerName: 'Joana Diaz Lopez', sellerType: 'desconocido' }
    expect(publicSellerName(row)).toBe('')
    expect(rentalAdvertiserLine({ ...row, sellerName: publicSellerName(row) } as never, es)).toBe(
      'Anunciante sin identificar'
    )
  })

  it('keeps a Facebook seller only when the row is a declared agency', () => {
    expect(
      publicSellerName({
        source: 'facebook',
        sellerName: 'Inmobiliaria Sur',
        sellerType: 'inmobiliaria',
      })
    ).toBe('Inmobiliaria Sur')
  })

  it('keeps the business names the other portals publish', () => {
    expect(
      publicSellerName({
        source: 'infocasas',
        sellerName: 'Grupo Avanza',
        sellerType: 'inmobiliaria',
      })
    ).toBe('Grupo Avanza')
    expect(publicSellerName({ source: 'casasweb', sellerName: '  Casasweb ' })).toBe('Casasweb')
  })

  it('returns an empty string for a missing or non-text name', () => {
    expect(publicSellerName({ source: 'infocasas' })).toBe('')
    expect(publicSellerName({ source: 'infocasas', sellerName: 42 })).toBe('')
  })
})
