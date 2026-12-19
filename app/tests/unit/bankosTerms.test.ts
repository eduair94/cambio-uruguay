import { describe, expect, it } from 'vitest'
import {
  BANK_TERMS_MAX_AGE_DAYS,
  capLabel,
  dayLabel,
  daysLeft,
  termsFor,
  termsLine,
  toBankTerms,
  toBankTermsResponse,
  untilLabel,
  uruguayToday,
  type BankTerms,
} from '~/utils/bankosTerms'

const NOW = new Date('2026-12-18T15:00:00Z')
const raw = (over: Record<string, unknown> = {}) => ({
  name: 'Napoleón',
  from: '2026-12-16',
  until: '2027-01-31',
  days: 'Todos los días',
  capText: 'Tope de compra $10.000',
  capAmount: 10000,
  capCurrency: 'UYU',
  capKind: 'purchase',
  capPer: null,
  noCap: false,
  sourceUrl: 'https://www.scotiabank.com.uy/Personas/Tarjetas/Beneficios/default',
  checkedAt: '2026-12-18T08:41:10.000Z',
  ...over,
})
const terms = (over: Record<string, unknown> = {}): BankTerms => toBankTerms(raw(over), NOW)!

describe('toBankTerms: sólo lo vigente, campo por campo', () => {
  it('pasa lo que la página muestra y nada más', () => {
    expect(toBankTerms(raw({ internal: 'x' }), NOW)).toEqual({
      until: '2027-01-31',
      days: 'Todos los días',
      capText: 'Tope de compra $10.000',
      capAmount: 10000,
      capCurrency: 'UYU',
      capKind: 'purchase',
      capPer: null,
      noCap: false,
      sourceUrl: 'https://www.scotiabank.com.uy/Personas/Tarjetas/Beneficios/default',
      checkedOn: '2026-12-18',
    })
  })

  it('un beneficio vencido o que todavía no empezó no se muestra; el que termina hoy, sí', () => {
    expect(toBankTerms(raw({ until: '2026-12-17' }), NOW)).toBeNull()
    expect(toBankTerms(raw({ from: '2026-12-19' }), NOW)).toBeNull()
    expect(toBankTerms(raw({ until: '2026-12-18' }), NOW)?.until).toBe('2026-12-18')
  })

  it('el día es el de Uruguay: a las 01:00 UTC del 19 todavía es 18', () => {
    const late = new Date('2026-12-19T01:00:00Z')
    expect(uruguayToday(late)).toBe('2026-12-18')
    expect(
      toBankTerms(raw({ until: '2026-12-18', checkedAt: late.toISOString() }), late)
    ).not.toBeNull()
  })

  it('una lectura vieja (fuente caída) deja de mostrarse', () => {
    const old = new Date(NOW.getTime() - (BANK_TERMS_MAX_AGE_DAYS + 1) * 86_400_000).toISOString()
    expect(toBankTerms(raw({ checkedAt: old }), NOW)).toBeNull()
    expect(toBankTerms(raw({ checkedAt: 'ayer' }), NOW)).toBeNull()
  })

  it('una fuente que no es https, o sin nada que mostrar, no pasa', () => {
    expect(toBankTerms(raw({ sourceUrl: 'javascript:alert(1)' }), NOW)).toBeNull()
    expect(toBankTerms(raw({ sourceUrl: 'http://banco.test/' }), NOW)).toBeNull()
    expect(toBankTerms(raw({ capText: null, capAmount: null, until: null }), NOW)).toBeNull()
    expect(toBankTerms(null, NOW)).toBeNull()
  })

  it('un monto sin moneda, o un «por…» fuera de la lista, no se afirma', () => {
    expect(terms({ capCurrency: 'EUR' })).toMatchObject({ capAmount: null, capCurrency: null })
    expect(terms({ capPer: 'por semana' }).capPer).toBeNull()
    expect(terms({ capKind: 'otra' }).capKind).toBe('unspecified')
    expect(terms({ capText: null, capAmount: 500, noCap: true })).toMatchObject({
      capAmount: null,
      capKind: null,
      noCap: true,
    })
  })
})

describe('los rótulos', () => {
  it('el tope con las palabras del banco', () => {
    expect(capLabel(terms())).toBe('Tope de compra $ 10.000')
    expect(capLabel(terms({ capKind: 'purchase', capPer: 'por compra' }))).toBe(
      'Tope de compra $ 10.000'
    )
    expect(capLabel(terms({ capKind: 'discount', capAmount: 1500, capPer: 'por compra' }))).toBe(
      'Tope de descuento $ 1.500 por compra'
    )
    expect(
      capLabel(terms({ capKind: 'discount', capAmount: 5000, capPer: 'por mes y por cuenta' }))
    ).toBe('Tope de descuento $ 5.000 por mes y por cuenta')
    expect(capLabel(terms({ capKind: 'unspecified', capPer: 'por compra' }))).toBe(
      'Tope $ 10.000 por compra'
    )
    expect(capLabel(terms({ capCurrency: 'USD', capAmount: 300 }))).toBe('Tope de compra US$ 300')
    expect(capLabel(terms({ capAmount: 1250000 }))).toBe('Tope de compra $ 1.250.000')
  })

  it('dos montos en la frase: «Con tope», sin número; sin tope declarado: «Sin tope»', () => {
    expect(capLabel(terms({ capAmount: null }))).toBe('Con tope')
    expect(capLabel(terms({ capText: null, capAmount: null, noCap: true }))).toBe('Sin tope')
    expect(capLabel(terms({ capText: null, capAmount: null }))).toBe('')
  })

  it('la fecha de fin, con el año sólo cuando no es el de hoy', () => {
    expect(untilLabel(terms(), NOW)).toBe('hasta el 31 de enero de 2027')
    expect(untilLabel(terms({ until: '2026-12-31' }), NOW)).toBe('hasta el 31 de diciembre')
    expect(untilLabel(terms({ until: null }), NOW)).toBe('')
    expect(dayLabel('2026-09-05', NOW)).toBe('5 de setiembre')
    expect(daysLeft(terms({ until: '2026-12-18' }), NOW)).toBe(0)
    expect(daysLeft(terms({ until: '2026-12-25' }), NOW)).toBe(7)
    expect(daysLeft(terms({ until: null }), NOW)).toBeNull()
  })

  it('la línea de la lista junta lo que haya', () => {
    expect(termsLine(terms(), NOW)).toBe('Tope de compra $ 10.000 · hasta el 31 de enero de 2027')
    expect(termsLine(terms({ until: null }), NOW)).toBe('Tope de compra $ 10.000')
    expect(termsLine(terms({ capText: null, capAmount: null, until: '2026-12-31' }), NOW)).toBe(
      'hasta el 31 de diciembre'
    )
  })
})

describe('toBankTermsResponse / termsFor', () => {
  const doc = {
    generatedAt: '2026-12-18T08:41:10.000Z',
    sources: [{ bankId: 'scotiabank', note: 'no viaja' }],
    terms: {
      scotiabank: { napoleon: raw(), vencido: raw({ until: '2026-11-30' }) },
      brou: { viejo: raw({ checkedAt: '2026-11-01T00:00:00Z' }) },
    },
  }

  it('arma bankId → brandId sólo con lo vigente, y un banco sin nada vigente no figura', () => {
    const response = toBankTermsResponse(doc, NOW)
    expect(Object.keys(response)).toEqual(['generatedAt', 'terms'])
    expect(Object.keys(response.terms)).toEqual(['scotiabank'])
    expect(Object.keys(response.terms.scotiabank!)).toEqual(['napoleon'])
    expect(termsFor(response.terms, 'scotiabank', 'napoleon')?.capAmount).toBe(10000)
    expect(termsFor(response.terms, 'itau', 'napoleon')).toBeNull()
    expect(termsFor(null, 'scotiabank', 'napoleon')).toBeNull()
  })

  it('sin documento, vacío', () => {
    expect(toBankTermsResponse(null, NOW)).toEqual({ generatedAt: null, terms: {} })
    expect(toBankTermsResponse({ terms: 'roto' }, NOW)).toEqual({ generatedAt: null, terms: {} })
  })
})
