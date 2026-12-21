import { describe, expect, it } from 'vitest'
// Vive en la suite del APP a propósito (ver armadoresZonesParity.test.ts): el app puede importar la
// raíz, la raíz no puede cargar app/. El job de Tengui descarta un local que un emisor pone en otro
// departamento con estas cajas (classes/kingui/official/departments.ts); el mapa del sitio las usa
// para los filtros por departamento. Si divergen, el job y la página no hablan del mismo territorio.
import { DEPARTMENT_BOXES as JOB_BOXES } from '../../../classes/kingui/official/departments'
import { DEPARTMENT_BOXES } from '../../utils/uruguayBounds'

describe('las cajas de departamento del contraste oficial son las del sitio', () => {
  it('mismos departamentos con los mismos límites', () => {
    expect(JOB_BOXES).toEqual(DEPARTMENT_BOXES)
  })
})
