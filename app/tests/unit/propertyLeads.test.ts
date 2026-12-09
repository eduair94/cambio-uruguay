import { describe, expect, it } from 'vitest'
import {
  LEAD_SAMPLE_ONE_IN,
  escapeRegex,
  isLeadSample,
  maskPhone,
  presentLeadRow,
} from '../../utils/propertyLeads'

describe('maskPhone', () => {
  it('deja el prefijo y el final, y tapa el medio', () => {
    expect(maskPhone('+59897090772')).toBe('+598 97 *** 772')
    expect(maskPhone('+59829012345')).toBe('+598 29 *** 345')
  })

  it('nunca deja un número completo recuperable', () => {
    const masked = maskPhone('+59899123456')
    expect(masked).toContain('***')
    expect(masked.replace(/\D/g, '')).toHaveLength(8)
  })

  it('con un valor corto no inventa', () => {
    expect(maskPhone('1')).toBe('***')
  })
})

describe('escapeRegex', () => {
  it('escapa lo que rompería una búsqueda', () => {
    expect(escapeRegex('Pérez (hijo).')).toBe('Pérez \\(hijo\\)\\.')
    expect(escapeRegex('a+b')).toBe('a\\+b')
    expect(escapeRegex('centro')).toBe('centro')
  })
})

describe('muestra gratis', () => {
  const phones = Array.from({ length: 4000 }, (_, i) => `+5989${String(1_000_000 + i * 37)}`)

  it('destapa una fracción fija de los números, cerca de uno cada LEAD_SAMPLE_ONE_IN', () => {
    const share = phones.filter(isLeadSample).length / phones.length
    expect(share).toBeGreaterThan(0.5 / LEAD_SAMPLE_ONE_IN)
    expect(share).toBeLessThan(1.5 / LEAD_SAMPLE_ONE_IN)
  })

  it('decide por el número, escrito como sea', () => {
    const sample = phones.find(isLeadSample)!
    const national = sample.replace('+598', '')
    expect(isLeadSample(national)).toBe(true)
    expect(isLeadSample(`598 ${national.slice(0, 2)} ${national.slice(2)}`)).toBe(true)
    expect(isLeadSample('')).toBe(false)
  })

  it('completa con acceso, marcada como muestra o censurada sin él', () => {
    const sample = phones.find(isLeadSample)!
    const other = phones.find(p => !isLeadSample(p))!
    expect(presentLeadRow({ phone: other }, true)).toEqual({ phone: other, masked: false })
    expect(presentLeadRow({ phone: sample }, false)).toEqual({
      phone: sample,
      masked: false,
      sample: true,
    })
    expect(presentLeadRow({ phone: other }, false)).toEqual({
      phone: maskPhone(other),
      masked: true,
    })
  })
})
