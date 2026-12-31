import { describe, expect, it } from 'vitest'
import { uyFiguresFallback, withDatedFigures } from '../../server/utils/uyFiguresFallback'

const VISPERA = new Date('2027-01-01T02:59:00Z')
const PRIMERO = new Date('2027-01-01T03:00:00Z')

describe('las cifras con fecha de inicio publicada', () => {
  it('el respaldo cambia a la medianoche de Uruguay, sin reiniciar el servidor', () => {
    expect(uyFiguresFallback(VISPERA)).toMatchObject({ salarioMinimo: 25383, boletoStm: 52 })
    expect(uyFiguresFallback(PRIMERO)).toMatchObject({ salarioMinimo: 26300, boletoStm: 54.5 })
  })

  it('sube lo que el job guardó ayer, y no toca lo demás', () => {
    const ayer = { ...uyFiguresFallback(VISPERA), bpc: 7200, asOf: '2026-12-31' }
    expect(withDatedFigures(ayer, VISPERA)).toEqual(ayer)
    expect(withDatedFigures(ayer, PRIMERO)).toEqual({
      ...ayer,
      salarioMinimo: 26300,
      boletoStm: 54.5,
    })
  })

  it('no baja un valor más nuevo que trajo el job', () => {
    const nuevo = { ...uyFiguresFallback(PRIMERO), boletoStm: 60 }
    expect(withDatedFigures(nuevo, PRIMERO).boletoStm).toBe(60)
  })
})
