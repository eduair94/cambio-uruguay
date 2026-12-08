import { describe, expect, it } from 'vitest'
import { escapeRegex, maskPhone } from '../../utils/propertyLeads'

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
