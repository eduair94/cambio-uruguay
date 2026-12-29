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
  listenWholeNumberThousands,
  wholeAmountInserted,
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

describe('wholeAmountInserted', () => {
  const paste = (data: string | null, target = field('')) => ({
    target,
    inputType: 'insertFromPaste',
    data,
  })

  it('reads a pasted Uruguayan amount instead of letting the browser mangle it', () => {
    expect(wholeAmountInserted(paste('10.000,50'))).toBe('10000')
    expect(wholeAmountInserted(paste('US$ 1.500,50'))).toBe('1500')
    expect(wholeAmountInserted(paste('$ 1.250.000'))).toBe('1250000')
    expect(wholeAmountInserted(paste('-5.000'))).toBe('-5000')
  })

  it('stays out when there is no thousands group, no data or a decimal field', () => {
    for (const data of ['1500', '1,5', '12.05', '0.0005', 'abc', '', null])
      expect(wholeAmountInserted(paste(data))).toBeNull()
    expect(wholeAmountInserted(paste('10.000,50', field('', { step: 'any' })))).toBeNull()
    expect(wholeAmountInserted(paste('10.000,50', field('', { type: 'text' })))).toBeNull()
  })

  it('inserts the clean number in place of the pasted text', () => {
    const listeners = new Map<string, (event: unknown) => void>()
    const inserted: string[] = []
    listenWholeNumberThousands({
      addEventListener: (type: string, fn: (event: unknown) => void) => listeners.set(type, fn),
      removeEventListener: () => {},
      execCommand: (_command: string, _ui: boolean, text: string) => inserted.push(text),
    } as unknown as Document)
    let prevented = 0
    const send = (data: string) =>
      listeners.get('beforeinput')!({ ...paste(data), preventDefault: () => prevented++ })
    send('10.000,50')
    // El texto ya limpio vuelve a pasar por el mismo listener y no se intercepta otra vez.
    send('10000')
    expect(inserted).toEqual(['10000'])
    expect(prevented).toBe(1)
  })
})

describe('digits after a typed separator', () => {
  /** Un campo que se comporta como el del navegador: lo que no se frena, entra al final. */
  const typeInto = (el: ReturnType<typeof field>, insert?: (text: string) => unknown) => {
    const listeners = new Map<string, (event: unknown) => void>()
    const send = (data: string | null, inputType = 'insertText') => {
      let stopped = false
      listeners.get('beforeinput')!({
        target: el,
        inputType,
        data,
        preventDefault: () => (stopped = true),
      })
      if (stopped) return
      el.value = inputType === 'deleteContentBackward' ? el.value.slice(0, -1) : el.value + data
    }
    listenWholeNumberThousands({
      addEventListener: (type: string, fn: (event: unknown) => void) => listeners.set(type, fn),
      removeEventListener: () => {},
      execCommand: (_command: string, _ui: boolean, text: string) => (insert ?? send)(text),
    } as unknown as Document)
    return {
      type: (text: string) => [...text].forEach(key => send(key)),
      backspace: () => send(null, 'deleteContentBackward'),
      fire: (type: string, init = {}) => listeners.get(type)!({ target: el, ...init }),
    }
  }
  const typed = (text: string, el = field('')) => {
    typeInto(el).type(text)
    return el.value
  }

  it('drops the cents instead of multiplying the amount by a hundred', () => {
    expect(typed('45000,50')).toBe('45000')
    expect(typed('45000,5')).toBe('45000')
    expect(typed('45.000,50')).toBe('45000')
    expect(typed('45000.50')).toBe('45000')
    expect(typed('1,250,000.50')).toBe('1250000')
  })

  it('still reads the separator of thousands', () => {
    expect(typed('45.000')).toBe('45000')
    expect(typed('1.250.000')).toBe('1250000')
    expect(typed('45,000')).toBe('45000')
    expect(typed('1,250,000')).toBe('1250000')
  })

  it('does not lose the thousands when the browser refuses the insertion', () => {
    const el = Object.assign(field(''), { dispatchEvent: () => true })
    typeInto(el, () => false).type('45.000')
    expect(el.value).toBe('45000')
  })

  it('leaves a leading comma and decimal fields as they were', () => {
    expect(typed(',5')).toBe('5')
    expect(typed('45,50', field('', { step: 'any' }))).toBe('45,50')
  })

  it('forgets the separator after a deletion, a click or leaving the field', () => {
    for (const reset of ['pointerdown', 'focusout']) {
      const el = field('')
      const keys = typeInto(el)
      keys.type('45,5')
      keys.fire(reset)
      keys.type('6')
      expect(el.value).toBe('456')
    }
    for (const key of [
      { key: 'a', ctrlKey: true },
      { key: 'a', metaKey: true },
      { key: 'Home' },
      { key: 'ArrowUp' },
    ]) {
      const el = field('')
      const keys = typeInto(el)
      keys.type('45000,50')
      keys.fire('keydown', key)
      el.value = ''
      keys.type('30000')
      expect(el.value).toBe('30000')
    }
    const el = field('')
    const keys = typeInto(el)
    keys.type('450,5')
    keys.backspace()
    keys.type('7')
    expect(el.value).toBe('457')
  })
})
