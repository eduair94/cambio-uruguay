// «Vendo / Compro» de la portada: el formulario nuevo habla de una operación y una moneda, y por
// dentro sigue el par `from`/`to`/sentido que llevan las URL compartidas y el formulario guardado.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  formatConverterAmount,
  isSellingPair,
  pairCounter,
  pairSubject,
  withAmountInOtherCurrency,
  withCounter,
  withOperation,
  withSubject,
  type ConverterPair,
} from '../../utils/homeConverter'

const pair = (from: string, to: string, forward = true): ConverterPair => ({ from, to, forward })

describe('what an old URL means in the new form', () => {
  it.each([
    // ?from=USD&to=UYU&amount=100
    [pair('USD', 'UYU'), 'USD', 'UYU', true],
    // ?from=UYU&to=USD&amount=4050: "I have pesos, I want dollars"
    [pair('UYU', 'USD'), 'USD', 'UYU', false],
    // &dir=r
    [pair('USD', 'UYU', false), 'USD', 'UYU', false],
    [pair('UYU', 'USD', false), 'USD', 'UYU', true],
    // a pair without pesos
    [pair('USD', 'EUR'), 'USD', 'EUR', true],
    [pair('USD', 'EUR', false), 'USD', 'EUR', false],
  ])('%o', (value, subject, counter, selling) => {
    expect(pairSubject(value)).toBe(subject)
    expect(pairCounter(value)).toBe(counter)
    expect(isSellingPair(value)).toBe(selling)
  })

  it('pesos against pesos still talks about dollars and can be used', () => {
    expect(pairSubject(pair('UYU', 'UYU'))).toBe('USD')
    expect(withOperation(pair('UYU', 'UYU'), true)).toEqual(pair('USD', 'UYU', true))
    expect(withOperation(pair('UYU', 'UYU'), false)).toEqual(pair('USD', 'UYU', false))
  })
})

describe('the controls change one thing each', () => {
  const all = [
    pair('USD', 'UYU'),
    pair('USD', 'UYU', false),
    pair('UYU', 'USD'),
    pair('UYU', 'USD', false),
    pair('USD', 'EUR'),
  ]

  it('the operation keeps the currency and where the amount is written', () => {
    for (const value of all) {
      for (const selling of [true, false]) {
        const next = withOperation(value, selling)
        expect(isSellingPair(next)).toBe(selling)
        expect([next.from, next.to]).toEqual([value.from, value.to])
      }
    }
  })

  it('the currency keeps the operation', () => {
    for (const value of all) {
      const next = withSubject(value, 'BRL')
      expect(pairSubject(next)).toBe('BRL')
      expect(pairCounter(next)).toBe(pairCounter(value))
      expect(isSellingPair(next)).toBe(isSellingPair(value))
    }
    // Picking the currency it was being exchanged for falls back to pesos.
    expect(withSubject(pair('USD', 'EUR'), 'EUR')).toEqual(pair('EUR', 'UYU'))
  })

  it('the other currency keeps the operation and the subject', () => {
    for (const value of all) {
      const next = withCounter(value, 'ARS')
      expect(pairSubject(next)).toBe('USD')
      expect(pairCounter(next)).toBe('ARS')
      expect(isSellingPair(next)).toBe(isSellingPair(value))
    }
    expect(withCounter(pair('UYU', 'USD'), 'UYU')).toEqual(pair('UYU', 'USD'))
    expect(withCounter(pair('USD', 'UYU'), 'USD')).toEqual(pair('USD', 'UYU'))
  })

  it('the amount in the other currency is the same operation, and goes back', () => {
    for (const value of all.slice(0, 4)) {
      const next = withAmountInOtherCurrency(value)
      expect(next.from).toBe(value.to)
      expect(isSellingPair(next)).toBe(isSellingPair(value))
      expect(withAmountInOtherCurrency(next)).toEqual(value)
    }
  })
})

describe('the result names its currency', () => {
  it('pesos with the sign, anything else with its code', () => {
    expect(formatConverterAmount(4054, 'UYU')).toMatch(/^\$\s4\.054,00$/)
    expect(formatConverterAmount(97.8, 'USD')).toBe('97,80 USD')
  })
})

describe('the filters stay in the server HTML', () => {
  const filters = readFileSync(
    join(__dirname, '..', '..', 'components', 'home', 'MarketFilters.vue'),
    'utf8'
  )

  // Vuetify renders no overlay on the server: a dialog from the start would take the labels and the
  // explanation of "online / presencial" out of the HTML that has carried them.
  it('are a hidden block until somebody opens them, then a dialog', () => {
    expect(filters).toMatch(/!opened\.value \? 'div' : smAndUp\.value \? VDialog : VBottomSheet/)
    expect(filters).toContain('{ hidden: true }')
    expect(filters).toMatch(/<DialogHeader\s+v-if="opened"/)
    for (const key of ['channelFilter.hint', 'departmentFilter.label', 'frozenFilter.label'])
      expect(filters).toContain(key)
  })
})
