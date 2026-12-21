/**
 * 21/12/2026: un alquiler de «20.000» en `/credito-fiscal-por-alquiler-uruguay` daba «Hasta $ 19»
 * de crédito: el navegador acepta «20.000» en un `type="number"` y lo lee como 20. Y tecleando
 * «45.000» en `/salario-vacacional-uruguay` quedaba 4500: con «45.0» el modelo vuelve como «45».
 */
import { describe, expect, it } from 'vitest'
import {
  acceptsOnlyWholeNumbers,
  blocksSeparatorKey,
  fixWholeNumberField,
  wholeNumberThousands,
} from '~/utils/wholeNumberInput'

describe('acceptsOnlyWholeNumbers', () => {
  it('treats a missing or integer step as whole numbers only', () => {
    expect(acceptsOnlyWholeNumbers(null)).toBe(true)
    expect(acceptsOnlyWholeNumbers('')).toBe(true)
    expect(acceptsOnlyWholeNumbers('1')).toBe(true)
    expect(acceptsOnlyWholeNumbers('100')).toBe(true)
  })

  it('leaves decimal fields alone', () => {
    expect(acceptsOnlyWholeNumbers('any')).toBe(false)
    expect(acceptsOnlyWholeNumbers('0.01')).toBe(false)
    expect(acceptsOnlyWholeNumbers('0.5')).toBe(false)
  })
})

describe('wholeNumberThousands', () => {
  it('reads dot thousands', () => {
    expect(wholeNumberThousands('20.000')).toBe('20000')
    expect(wholeNumberThousands('1.000.000')).toBe('1000000')
    // Typing on after the first group: «1.000» → «1000», then «.000» is added.
    expect(wholeNumberThousands('1000.000')).toBe('1000000')
  })

  it('leaves everything else as typed', () => {
    for (const value of [
      '20000',
      '20.5',
      '20.50',
      '20.0000',
      '',
      '-1.000',
      '1,000',
      '0.125',
      '00.500',
    ]) {
      expect(wholeNumberThousands(value)).toBeNull()
    }
  })
})

const field = (value: string, attrs: { type?: string; step?: string; tagName?: string } = {}) => ({
  tagName: attrs.tagName ?? 'INPUT',
  type: attrs.type ?? 'number',
  value,
  getAttribute: (name: string) => (name === 'step' ? (attrs.step ?? null) : null),
})

describe('fixWholeNumberField', () => {
  it('hands the whole number to a whole-number field', () => {
    const el = field('20.000')
    expect(fixWholeNumberField(el)).toBe(true)
    expect(el.value).toBe('20000')
  })

  it('does not touch decimal, text or non-input fields', () => {
    for (const el of [
      field('1.500', { step: '0.01' }),
      field('1.250', { step: 'any' }),
      field('20.000', { type: 'text' }),
      field('20.000', { tagName: 'TEXTAREA' }),
    ]) {
      const before = el.value
      expect(fixWholeNumberField(el)).toBe(false)
      expect(el.value).toBe(before)
    }
    expect(fixWholeNumberField(null)).toBe(false)
  })
})

describe('blocksSeparatorKey', () => {
  const key = (data: string, target = field(''), inputType = 'insertText') => ({
    target,
    inputType,
    data,
  })

  it('keeps a typed dot or comma out of a whole-number field', () => {
    expect(blocksSeparatorKey(key('.'))).toBe(true)
    expect(blocksSeparatorKey(key(','))).toBe(true)
  })

  it('lets digits, pastes and decimal fields through', () => {
    expect(blocksSeparatorKey(key('5'))).toBe(false)
    expect(blocksSeparatorKey(key('45.000', field(''), 'insertFromPaste'))).toBe(false)
    expect(blocksSeparatorKey(key('.', field('', { step: 'any' })))).toBe(false)
    expect(blocksSeparatorKey(key('.', field('', { type: 'text' })))).toBe(false)
  })
})
