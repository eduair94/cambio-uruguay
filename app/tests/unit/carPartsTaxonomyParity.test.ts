import { describe, expect, it } from 'vitest'
// Vive en la suite del APP a propósito (ver storeConstantsParity.test.ts): el app sí puede importar
// la raíz. El job guarda en cada fila un slug de classes/repuestos/pieces.ts; una pieza que falte de
// este lado saldría en la página con su slug y sin su filtro.
import { PART_PIECES, PART_SYSTEMS } from '../../../classes/repuestos/pieces'
import { CAR_PART_PIECES, CAR_PART_SYSTEMS } from '../../utils/carPartsTaxonomy'

describe('la taxonomía de repuestos de la página es la del job', () => {
  it('mismos sistemas y mismas piezas, con el mismo nombre', () => {
    expect(CAR_PART_SYSTEMS).toEqual(PART_SYSTEMS)
    expect(CAR_PART_PIECES).toEqual(
      PART_PIECES.map(({ slug, label, system }) => ({ slug, label, system }))
    )
  })
})
