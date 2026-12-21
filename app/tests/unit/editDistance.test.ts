import { describe, expect, it } from 'vitest'
import { editDistance } from '../../utils/editDistance'

describe('editDistance', () => {
  it('counts insertions, deletions, substitutions and swaps as one each', () => {
    expect(editDistance('farmacia', 'farmacia')).toBe(0)
    expect(editDistance('farmasia', 'farmacia')).toBe(1)
    expect(editDistance('pizeria', 'pizzeria')).toBe(1)
    expect(editDistance('heladeria', 'heladria')).toBe(1)
    expect(editDistance('gmial', 'gmail')).toBe(1)
    expect(editDistance('', 'abc')).toBe(3)
  })

  it('stops early past the bound and says so with max + 1', () => {
    expect(editDistance('farmacia', 'zapateria', 1)).toBe(2)
    expect(editDistance('a', 'abcdef', 2)).toBe(3)
    expect(editDistance('farmasia', 'farmacia', 1)).toBe(1)
  })
})
