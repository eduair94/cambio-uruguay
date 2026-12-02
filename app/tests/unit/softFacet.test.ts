// Sentry CAMBIO-URUGUAY-BACKEND-C: una faceta del directorio que se pasa de su maxTimeMS no puede
// convertir /api/equipar/productos entero en un 503.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { softFacet } from '../../server/utils/softFacet'

const mongoError = (name: string, code?: number) => Object.assign(new Error('x'), { name, code })

describe('softFacet', () => {
  it('devuelve el valor de la faceta cuando contesta', async () => {
    expect(await softFacet(Promise.resolve([1]), [])).toEqual({ value: [1], degraded: false })
  })

  it('una faceta que se pasó de su maxTimeMS vuelve vacía y marcada', async () => {
    const work = Promise.reject(mongoError('MongoServerError', 50))
    expect(await softFacet(work, [])).toEqual({ value: [], degraded: true })
  })

  it('un corte de red con Mongo también se degrada', async () => {
    const work = Promise.reject(mongoError('MongoNetworkTimeoutError'))
    expect(await softFacet(work, 0)).toEqual({ value: 0, degraded: true })
  })

  it('un error de la consulta misma sigue saliendo (y se reporta)', async () => {
    await expect(softFacet(Promise.reject(mongoError('MongoServerError', 2)), [])).rejects.toThrow()
    await expect(softFacet(Promise.reject(new TypeError('bug')), [])).rejects.toThrow('bug')
  })
})

describe('retailProductos usa la faceta degradable', () => {
  const shared = readFileSync(
    join(__dirname, '..', '..', 'server', 'utils', 'retailProductos.ts'),
    'utf8'
  )

  it('las facetas pasan por softFacet; el conteo y las filas no', () => {
    expect(shared).toContain('softFacet(')
    expect(shared).toMatch(/model\.countDocuments\(match\)\.maxTimeMS\(FACET_MS\),/)
    expect(shared).not.toMatch(/softFacet\(\s*model\.countDocuments\(match\)\./)
  })

  it('una respuesta con alguna faceta vacía por falla no se cachea', () => {
    expect(shared).toMatch(/degraded\s*\?\s*'no-store'/)
  })
})
