import { describe, expect, it } from 'vitest'
import { PC_FIXTURE_GRID, PC_FIXTURE_OFFERS } from '../fixtures/pcParts'
import { pcBuilderAnswer, pcBuilderQuery, pcMissing, pcPartsOf } from '../../utils/pcBuilder'
import { pcTowerPieces } from '../../utils/pcTower'

const piecesOf = (raw: Record<string, string>) => {
  const slots = pcBuilderAnswer(PC_FIXTURE_OFFERS, PC_FIXTURE_GRID, pcBuilderQuery(raw)).slots!
  return pcTowerPieces(slots, pcMissing(pcPartsOf(slots)))
}

describe('qué dibuja la torre', () => {
  it('cada pieza puesta, con su modelo sin la marca', () => {
    const pieces = piecesOf({})
    expect(pieces.gpu).toEqual({ state: 'placed', text: 'RTX 4060', shape: 'larga', count: 1 })
    expect(pieces.cpu.text).toBe('Ryzen 5 5600')
    expect(pieces.ram).toMatchObject({ text: '16 GB DDR4', count: 2 })
    expect(pieces.storage.shape).toBe('m2')
  })

  it('el cooler que trae el procesador no falta: se dibuja el chico', () => {
    expect(piecesOf({}).cooler).toMatchObject({ state: 'unneeded', shape: 'chico' })
  })

  it('lo que falta queda marcado, y un disco de 3,5 va en su bahía', () => {
    const pieces = piecesOf({ piezas: 'zonic-cpu-14900k,fb-hdd-1tb' })
    expect(pieces.cooler.state).toBe('missing')
    expect(pieces.motherboard.state).toBe('missing')
    // Con gráficos integrados la placa de video no hace falta.
    expect(pieces.gpu.state).toBe('unneeded')
    expect(pieces.storage.shape).toBe('sata')
  })
})
