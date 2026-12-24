import { describe, expect, it, vi } from 'vitest'
import { createIneRentReader } from '../../server/utils/ineRents'
import data from '../../utils/ineBarrioRentsData.json'
import {
  createIneRentLookup,
  INE_COMPOSITE_ZONES,
  INE_RENTS_BAKED,
  newestIneRents,
} from '../../utils/ineBarrioRents'
import { rentalBarrioIneCopy } from '../../utils/rentalBarrioCopy'

const ineBarrioRent = createIneRentLookup(INE_RENTS_BAKED)

describe('el alquiler firmado por barrio (INE)', () => {
  it('trae los barrios, el mismo mes de un año antes y promedios en escala', () => {
    expect(data.barrios.length).toBeGreaterThanOrEqual(60)
    expect(data.period).toMatch(/^\d{4}-\d{2}$/)
    expect(data.previousPeriod.slice(4)).toBe(data.period.slice(4))
    expect(Number(data.period.slice(0, 4)) - Number(data.previousPeriod.slice(0, 4))).toBe(1)
    for (const row of data.barrios) {
      expect(row.contracts).toBeGreaterThan(0)
      expect(row.average / data.montevideo.average).toBeGreaterThan(0.4)
      expect(row.average / data.montevideo.average).toBeLessThan(2.5)
    }
  })

  // Si el INE renombra o parte una zona, la fila deja de encontrarse sin error: esto lo dice.
  it('toda zona compuesta sigue existiendo, y toda fila con coma o abreviatura está declarada', () => {
    const names = data.barrios.map(row => row.name)
    for (const zone of INE_COMPOSITE_ZONES) expect(names).toContain(zone)
    for (const name of names.filter(value => /[,.]/.test(value)))
      expect(INE_COMPOSITE_ZONES).toContain(name)
  })

  it('encuentra el barrio por su nombre, con o sin tildes, y por la zona que lo junta', () => {
    const row = (name: string) => data.barrios.find(item => item.name === name)!
    expect(ineBarrioRent('Montevideo', 'Pocitos')).toMatchObject({
      average: row('Pocitos').average,
      contracts: row('Pocitos').contracts,
      grouped: false,
    })
    expect(ineBarrioRent('Montevideo', 'CORDON')?.average).toBe(row('Cordón').average)
    expect(ineBarrioRent('Montevideo', 'La Figurita')).toMatchObject({ grouped: false })
    const batlle = ineBarrioRent('Montevideo', 'Parque Batlle')
    expect(batlle).toMatchObject({ zone: 'Parque Batlle y Villa Dolores', grouped: true })
    expect(ineBarrioRent('Montevideo', 'Villa Dolores')).toBe(batlle)
  })

  it('se abstiene fuera de Montevideo y cuando el INE no nombra el barrio', () => {
    expect(ineBarrioRent('Canelones', 'Carrasco')).toBeNull()
    expect(ineBarrioRent('Montevideo', 'Colón')).toBeNull()
    expect(ineBarrioRent('Montevideo', 'Pocitos Nuevo')).toBeNull()
  })
})

describe('la foto de la base y la horneada', () => {
  const newer = { ...INE_RENTS_BAKED, period: '2099-01' }

  it('gana la de la base si es igual o más nueva', () => {
    expect(newestIneRents(newer)).toBe(newer)
    expect(newestIneRents({ ...INE_RENTS_BAKED }).period).toBe(INE_RENTS_BAKED.period)
  })

  it('vuelve a la horneada si falta, es más vieja o está incompleta', () => {
    const row = INE_RENTS_BAKED.barrios[0]!
    for (const stored of [
      null,
      {},
      { ...INE_RENTS_BAKED, period: '2020-01' },
      { ...newer, barrios: [] },
      { ...newer, montevideo: undefined },
      { ...newer, barrios: [{ ...row, average: 0 }] },
      { ...newer, period: 'octubre' },
    ])
      expect(newestIneRents(stored)).toBe(INE_RENTS_BAKED)
  })

  it('lee la base una vez por hora y reintenta al minuto si falló', async () => {
    const find = vi.fn().mockRejectedValueOnce(new Error('sin base')).mockResolvedValue(newer)
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const read = createIneRentReader(find)
    expect((await read(0))('Montevideo', 'Pocitos')?.period).toBe(INE_RENTS_BAKED.period)
    await read(30_000)
    expect(find).toHaveBeenCalledTimes(1)
    expect((await read(61_000))('Montevideo', 'Pocitos')?.period).toBe('2099-01')
    await read(61_000 + 59 * 60_000)
    expect(find).toHaveBeenCalledTimes(2)
    quiet.mockRestore()
  })
})

describe('el texto del bloque', () => {
  const rent = {
    zone: 'Pocitos',
    grouped: false,
    average: 28731,
    contracts: 2544,
    previousAverage: 27500,
    period: '2026-10',
    montevideoAverage: 24233,
  }

  it('dice el período de doce meses, el promedio, los contratos y las dos comparaciones', () => {
    const { heading, lead, notes } = rentalBarrioIneCopy('Pocitos', rent)
    expect(heading).toBe('Lo que se firma en Pocitos, según el INE')
    expect(lead).toBe(
      'Los contratos que empezaron entre noviembre de 2025 y octubre de 2026 en Pocitos pagan $ 28.731 por mes en promedio, sobre 2.544 contratos. Es 19 % más que el promedio de Montevideo ($ 24.233) y 4 % más que un año antes ($ 27.500).'
    )
    expect(notes).toHaveLength(1)
  })

  it('avisa cuando la zona junta barrios y cuando hay pocos contratos', () => {
    const { lead, notes } = rentalBarrioIneCopy('Prado', {
      ...rent,
      zone: 'Prado y Nueva Savona',
      grouped: true,
      contracts: 40,
      average: 24233,
    })
    expect(lead).toContain('en Prado y Nueva Savona pagan')
    expect(lead).toContain('casi lo mismo que el promedio de Montevideo')
    expect(notes[0]).toContain('Prado y Nueva Savona')
    expect(notes[1]).toContain('pocos contratos')
  })
})
