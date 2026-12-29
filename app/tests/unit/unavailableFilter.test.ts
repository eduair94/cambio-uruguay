import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cortacespedMatch, cortacespedNormalizeQuery } from '../../utils/cortacesped'
import { carPartsMatch, carPartsNormalizeQuery } from '../../utils/carPartsDirectory'
import { equiparProductosMatch } from '../../server/utils/equiparProductos'
import { equiparProductosNormalize } from '../../utils/equiparProductos'

// Un aviso de Facebook que ya no se vende (vendido, reservado, pausado) lleva `unavailable` en su
// fila de `equiparlistings`, `movilidadlistings` y `cortacespedlistings` (lo escribe el job
// `currency-fb-photos`, docs/app/FB_FOTOS.md). Cada lectura de esas colecciones que ya deja afuera
// a los sospechosos tiene que dejar afuera también a los no disponibles: si una API olvida el
// filtro, el directorio sirve un aviso vendido hasta la próxima cosecha. En Mongo `unavailable:
// null` coincide con el campo ausente, que es lo que tiene toda fila vigente (y toda fila vieja).

const APP = join(__dirname, '..', '..')

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sources(path)
    return /\.(?:ts|vue)$/.test(name) ? [path] : []
  })
}

/** El filtro de los sospechosos vive tanto en `server/` como en `utils/` (el de cortadoras). */
const FILES = [...sources(join(APP, 'server')), ...sources(join(APP, 'utils'))]

const LISTING_COLLECTIONS =
  /EquiparListing|MovilidadListing|CortacespedListing|contenedorlistings|tecnologialistings|equiparlistings|movilidadlistings|cortacespedlistings/

/** Fijo, o según el lector pida ver aparte los de precio dudoso (el directorio, `precio=dudoso`). */
const LEAVES_OUT_DOUBTED = /suspect: (?:false|query\.precio === 'dudoso')/

const readsListings = FILES.filter(file => {
  const source = readFileSync(file, 'utf8')
  return LISTING_COLLECTIONS.test(source) && LEAVES_OUT_DOUBTED.test(source)
}).map(file => relative(APP, file).replaceAll('\\', '/'))

describe('los avisos no disponibles no se sirven', () => {
  it('toda lectura de los avisos que deja afuera a los sospechosos deja afuera a los no disponibles', () => {
    const missing = readsListings.filter(
      file => !readFileSync(join(APP, file), 'utf8').includes('unavailable: null')
    )
    expect(missing).toEqual([])
  })

  it('el barrido ve las lecturas que hay hoy: el directorio, la cortadora y el sommier', () => {
    // Si un renombrado dejara el barrido vacío, el test de arriba pasaría sin vigilar nada.
    expect(readsListings).toEqual(
      expect.arrayContaining([
        'server/utils/equiparProductos.ts',
        'server/api/sommier.get.ts',
        'utils/contenedores.ts',
        'utils/cortacesped.ts',
        'utils/tecnologia.ts',
      ])
    )
  })
})

describe('el filtro base de los directorios', () => {
  it('equipar y movilidad: el $match siempre excluye lo no disponible, con cualquier filtro puesto', () => {
    const plain = equiparProductosMatch(equiparProductosNormalize({}), '2026-12-01')
    expect(plain).toMatchObject({ suspect: false, unavailable: null })
    const filtered = equiparProductosMatch(
      equiparProductosNormalize({ categoria: 'heladera', condicion: 'usado', fuente: 'facebook' }),
      '2026-12-01'
    )
    expect(filtered).toMatchObject({ unavailable: null })
    // Una faceta que ignora su propio filtro no puede, además, volver a mostrar lo vendido.
    const facet = equiparProductosMatch(
      equiparProductosNormalize({ categoria: 'heladera' }),
      '2026-12-01',
      ['categoria']
    )
    expect(facet).toMatchObject({ unavailable: null })
  })

  it('repuestos: piezas y autos por partes excluyen siempre lo no disponible', () => {
    for (const tipo of ['', 'vehiculos']) {
      const match = carPartsMatch(carPartsNormalizeQuery({ tipo }), '2026-12-21T00:00:00.000Z') as {
        $and: Record<string, unknown>[]
      }
      expect(match.$and).toContainEqual({ unavailable: null })
    }
  })

  it('cortadoras: el $match siempre excluye lo no disponible', () => {
    const match = cortacespedMatch(cortacespedNormalizeQuery({}), '2026-12-07', 4) as {
      $and: Record<string, unknown>[]
    }
    expect(match.$and).toContainEqual({ unavailable: null })
    expect(match.$and).toContainEqual({ suspect: false })
  })
})
