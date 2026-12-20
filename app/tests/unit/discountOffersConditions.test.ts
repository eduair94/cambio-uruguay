import { describe, expect, it } from 'vitest'
import { distinctConditions, splitSharedConditions } from '~/utils/discountOffers'

const BASES = [
  'Descuento no acumulable con otras campañas vigentes ni aplica para eventos',
  'Descuento no acumulable con otras campañas vigentes',
  'No aplica para cuenta Pocket',
  'Beneficio sin tope de devolución',
]

describe('distinctConditions', () => {
  it('saca las iguales y las que otra ya dice entera', () => {
    expect(distinctConditions([...BASES, 'no aplica para cuenta pocket.'])).toEqual([
      'Descuento no acumulable con otras campañas vigentes ni aplica para eventos',
      'No aplica para cuenta Pocket',
      'Beneficio sin tope de devolución',
    ])
  })
  it('deja las vacías afuera', () => {
    expect(distinctConditions(['  ', 'Tope $ 500'])).toEqual(['Tope $ 500'])
  })
})

describe('splitSharedConditions', () => {
  it('las comunes van una vez y cada oferta queda con las suyas', () => {
    const out = splitSharedConditions([
      { id: 'a', conditions: [...BASES, 'Sólo Visa Infinite'] },
      { id: 'b', conditions: [...BASES] },
      { id: 'c', conditions: [...BASES.slice().reverse()] },
    ])
    expect(out.shared).toEqual([
      'Descuento no acumulable con otras campañas vigentes ni aplica para eventos',
      'No aplica para cuenta Pocket',
      'Beneficio sin tope de devolución',
    ])
    expect(out.own).toEqual({ a: ['Sólo Visa Infinite'], b: [], c: [] })
  })
  it('con una oferta no reparte nada', () => {
    const out = splitSharedConditions([{ id: 'a', conditions: BASES }])
    expect(out.shared).toEqual([])
    expect(out.own.a).toHaveLength(3)
  })
  it('sin nada en común no hay comunes', () => {
    const out = splitSharedConditions([
      { id: 'a', conditions: ['Uno'] },
      { id: 'b', conditions: ['Dos'] },
    ])
    expect(out).toEqual({ shared: [], own: { a: ['Uno'], b: ['Dos'] } })
  })
})
