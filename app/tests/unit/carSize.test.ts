import { describe, expect, it } from 'vitest'
import * as backend from '../../../classes/autos/size'
import { dimensionsBasisNote } from '../../utils/carDimensions'
import { carModelFactRows } from '../../utils/carModelFacts'
import {
  CAR_SIZES,
  CAR_SIZE_BOUNDS,
  carReferenceUrl,
  carSizeNote,
  formatCarSize,
} from '../../utils/carSize'

describe('el espejo del backend', () => {
  it('nombra los mismos tamaños con los mismos cortes', () => {
    expect(CAR_SIZES).toEqual(backend.CAR_SIZES)
    expect(CAR_SIZE_BOUNDS).toEqual(backend.CAR_SIZE_BOUNDS)
  })
})

describe('el tamaño dicho en la ficha', () => {
  it('lleva «≈» cuando no sale del aviso', () => {
    expect(formatCarSize({ type: 'chico', basis: 'advert' })).toBe('Chico')
    expect(formatCarSize({ type: 'muy_grande', basis: 'model' })).toBe('≈ Muy grande')
    expect(formatCarSize(null)).toBeNull()
  })

  it('explica el rango y el nombre con que se lo conoce', () => {
    expect(carSizeNote({ type: 'mediano' }, 'suv')).toBe(
      'Tamaño mediano entre los SUV: de 4,36 a 4,65 m de largo, lo que se conoce como segmento C.'
    )
    expect(carSizeNote({ type: 'mini' }, 'hatchback')).toContain('menos de 3,69 m')
    expect(carSizeNote({ type: 'chico' }, 'pickup')).toBe(
      'Tamaño chico entre las pick-ups: menos de 4,60 m de largo, lo que se conoce como pick-up compacta.'
    )
    expect(carSizeNote({ type: 'muy_grande' }, 'furgon')).toBe(
      'Tamaño muy grande entre los furgones: 5,50 m o más de largo.'
    )
    expect(carSizeNote({ type: 'chico' }, null)).toBe(
      'Tamaño chico, lo que se conoce como segmento B.'
    )
  })
})

describe('las medidas de referencia', () => {
  it('dicen qué decía la ficha cuando la contradicen, y enlazan el artículo', () => {
    const note = dimensionsBasisNote({ basis: 'reference', sellers: null, statedLengthMm: 4760 })
    expect(note).toContain('4,76 m')
    expect(note).toContain('Wikipedia')
    expect(carReferenceUrl({ article: 'Suzuki Baleno (2015)' })).toBe(
      'https://en.wikipedia.org/wiki/Suzuki_Baleno_(2015)'
    )
    expect(carReferenceUrl({ article: null })).toBeNull()
  })
})

describe('lo que el aviso no dice', () => {
  it('muestra sólo lo deducido, siempre con «≈»', () => {
    const fact = <T>(value: T) => ({ value, basis: 'model' as const, sellers: 9 })
    expect(
      carModelFactRows({
        doors: fact(5),
        transmission: fact('manual' as const),
        engine: null,
        seats: null,
        drivetrain: fact('4x4' as const),
      })
    ).toEqual([
      { label: 'Caja', value: '≈ Manual' },
      { label: 'Tracción', value: '≈ 4x4' },
      { label: 'Puertas', value: '≈ 5' },
    ])
    expect(carModelFactRows(null)).toEqual([])
  })
})
