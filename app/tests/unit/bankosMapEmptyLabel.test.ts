import { describe, expect, it } from 'vitest'
import { mapEmptyLabel } from '~/utils/bankos'

describe('mapEmptyLabel: el aviso del mapa vacío en el teléfono', () => {
  it('sin resultados en otras tarjetas, manda a ver por qué', () => {
    expect(mapEmptyLabel(0)).toBe('Ningún comercio con estos filtros · Ver por qué')
  })

  it('con resultados en otras tarjetas, lo dice en el mapa (la pista está en la otra pestaña)', () => {
    expect(mapEmptyLabel(1)).toBe('Con tus tarjetas no · Con otras: 1 marca')
    expect(mapEmptyLabel(5)).toBe('Con tus tarjetas no · Con otras: 5 marcas')
    expect(mapEmptyLabel(1200)).toBe('Con tus tarjetas no · Con otras: 1.200 marcas')
  })
})
