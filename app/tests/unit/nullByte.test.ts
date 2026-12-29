import { describe, expect, it } from 'vitest'
import { hasNullByte } from '../../utils/nullByte'

describe('una dirección con un carácter nulo', () => {
  it('se reconoce en la búsqueda y en la ruta', () => {
    expect(hasNullByte('/api/motos?q=%00')).toBe(true)
    expect(hasNullByte('/api/rentals?q=a%00b&page=2')).toBe(true)
    expect(hasNullByte('/historico/brou%00')).toBe(true)
  })

  it('no confunde un porcentaje escrito ni otros caracteres', () => {
    expect(hasNullByte('/buscar?q=100%2500')).toBe(false)
    expect(hasNullByte('/api/motos?q=yamaha%20fz')).toBe(false)
    expect(hasNullByte('/convertir/usd/uyu')).toBe(false)
  })
})
