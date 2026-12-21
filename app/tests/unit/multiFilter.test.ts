import { describe, expect, it } from 'vitest'
import {
  multiFilterLabel,
  multiFilterLike,
  multiFilterList,
  multiFilterMatch,
  multiFilterOf,
} from '../../utils/multiFilter'

describe('filtros de varias opciones', () => {
  it('una lista cerrada queda en su orden, sin repetidos ni inventados', () => {
    const allowed = ['usado', 'nuevo']
    expect(multiFilterOf('nuevo, usado,usado,roto', allowed)).toBe('usado,nuevo')
    expect(multiFilterOf(['nuevo', 'usado'], allowed)).toBe('usado,nuevo')
    expect(multiFilterOf(undefined, allowed)).toBe('')
    expect(multiFilterOf({ $ne: 'nuevo' }, allowed)).toBe('')
  })

  it('una lista abierta valida la forma, ordena y tiene tope', () => {
    const slug = /^[a-z0-9-]+$/
    expect(multiFilterLike('Uno,palio,uno,<b>', slug, true)).toBe('palio,uno')
    const many = Array.from({ length: 30 }, (_, index) => `m-${index}`).join(',')
    expect(multiFilterList(multiFilterLike(many, slug))).toHaveLength(12)
  })

  it('un valor es una igualdad y varios un $in', () => {
    expect(multiFilterMatch('usado')).toBe('usado')
    expect(multiFilterMatch('usado,nuevo')).toEqual({ $in: ['usado', 'nuevo'] })
  })

  it('se leen con «o»', () => {
    expect(multiFilterLabel('a,b', item => item.toUpperCase())).toBe('A o B')
    expect(multiFilterLabel('', item => item)).toBe('')
  })
})
