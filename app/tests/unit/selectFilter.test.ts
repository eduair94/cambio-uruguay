import { describe, expect, it } from 'vitest'
import { selectFilter } from '../../utils/countedOptions'
import { rentalTextMatches } from '../../utils/rentals'

describe('lo escrito en un buscador de opciones', () => {
  it('encuentra con el espacio que deja el teclado del teléfono y sin tildes', () => {
    expect(selectFilter('Pocitos, Montevideo (35)', 'pocitos ')).toEqual([0, 7])
    expect(selectFilter('Bella Unión, Artigas', 'bella union')).toEqual([0, 11])
    expect(selectFilter('Peñarol', 'PENAROL')).toEqual([0, 7])
    expect(rentalTextMatches('Cordón', ' cordon ')).toBe(true)
  })

  it('las palabras pueden ir salteadas, y una que no está lo descarta', () => {
    expect(selectFilter('Pando, Canelones (13)', 'pando canelones')).toBe(true)
    expect(selectFilter('Pando, Canelones (13)', 'pando rocha')).toBe(false)
  })

  it('sin nada escrito pasan todas', () => {
    expect(selectFilter('Pando', '  ')).not.toBe(false)
  })
})
