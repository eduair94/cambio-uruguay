import { describe, expect, it } from 'vitest'
import {
  DIRECTORIES_BY_KEY,
  type Directory,
  type DirectoryKey,
  POSTAL_SURCHARGE_PCT,
} from '../../../mcp/src/directories/registry'
import { weekdaysNamedIn as mcpWeekdays } from '../../../mcp/src/directories/weekdays'
import { normalizeAgencyQuery } from '~/utils/agencies'
import { appsHechasNormalizeQuery } from '~/utils/appsHechasDirectory'
import { armadoresStateFromQuery } from '~/utils/armadores'
import { weekdaysNamedIn } from '~/utils/bankos'
import { carPartsNormalizeQuery } from '~/utils/carPartsDirectory'
import { contenedorNormalize } from '~/utils/contenedores'
import { cortacespedNormalizeQuery } from '~/utils/cortacesped'
import { POSTAL_SURCHARGE } from '~/utils/courierShipping'
import { depositoNormalize } from '~/utils/depositos'
import { desarmaderosStateFromQuery } from '~/utils/desarmaderos'
import { emprendimientosStateFromQuery } from '~/utils/emprendimientos'
import { equiparProductosNormalize } from '~/utils/equiparProductos'
import { landNormalizeQuery } from '~/utils/land'
import { motoNormalizeQuery } from '~/utils/motos'
import { negociosNormalizeQuery } from '~/utils/negocios'
import { negocioRubro } from '~/utils/negociosRubros'
import { pcOffersQuery } from '~/utils/pcOffers'
import { normalizePropertySalesQuery } from '~/utils/propertySales'
import { residencialesNormalizeQuery } from '~/utils/residenciales'
import { solarEquipmentNormalize } from '~/utils/solarEquipment'
import { tecnologiaNormalizeQuery } from '~/utils/tecnologia'

// The assistant's `search_directory` offers filters by the name and the values each page reads from its
// address, written by hand in mcp/src/directories/registry.ts. A page ignores a filter it does not know
// without saying so: the assistant would answer «motos de menos de 125 cc» over every motorcycle, and
// hand out a link that shows them all. So every value it offers goes through the page's own normaliser
// here, and has to change the search.
type Normalize = (query: Record<string, unknown>) => unknown

const NORMALIZERS: Partial<Record<DirectoryKey, Normalize>> = {
  ventas: normalizePropertySalesQuery,
  terrenos: landNormalizeQuery,
  'depositos-alquiler': depositoNormalize,
  'depositos-venta': depositoNormalize,
  contenedores: contenedorNormalize,
  'casas-contenedor': contenedorNormalize,
  inmobiliarias: normalizeAgencyQuery,
  residenciales: query => residencialesNormalizeQuery(null, query),
  negocios: query => negociosNormalizeQuery(negocioRubro('dentistas')!, null, query),
  motos: motoNormalizeQuery,
  repuestos: carPartsNormalizeQuery,
  desarmaderos: desarmaderosStateFromQuery,
  cortacesped: cortacespedNormalizeQuery,
  solar: solarEquipmentNormalize,
  'componentes-pc': pcOffersQuery,
  'hogar-avisos': equiparProductosNormalize,
  emprendimientos: query => emprendimientosStateFromQuery(query),
  'apps-uruguayas': query => appsHechasNormalizeQuery('apps', query),
  'juegos-uruguayos': query => appsHechasNormalizeQuery('juegos', query),
  armadores: armadoresStateFromQuery,
  consolas: query => tecnologiaNormalizeQuery(query, 'consola'),
  tablets: query => tecnologiaNormalizeQuery(query, 'tablet'),
  monitores: query => tecnologiaNormalizeQuery(query, 'monitor'),
  smartwatches: query => tecnologiaNormalizeQuery(query, 'smartwatch'),
  lectores: query => tecnologiaNormalizeQuery(query, 'ereader'),
  proyectores: query => tecnologiaNormalizeQuery(query, 'proyector'),
  cuatriciclos: query => tecnologiaNormalizeQuery(query, 'cuatriciclo'),
}

/** Filters that are part of the page's path, or that only mean something next to another one. */
const ELSEWHERE: Partial<Record<DirectoryKey, string[]>> = { negocios: ['rubro'] }
const WITH: Partial<Record<DirectoryKey, Record<string, Record<string, string>>>> = {
  repuestos: { modelo: { marca: 'volkswagen' } },
  'hogar-avisos': { variante: { categoria: 'heladera' } },
  terrenos: { zona: { departamento: 'Maldonado' } },
}

/** The same filter name means another thing in another directory. */
const OWN_SAMPLES: Partial<Record<DirectoryKey, Record<string, string>>> = {
  'componentes-pc': { modelo: 'ram:ddr4:16' },
}

/** A plausible value for a filter described in words. */
const SAMPLES: Record<string, string> = {
  neighborhood: 'Pocitos',
  zona: 'maldonado/la-barra',
  marca: 'honda',
  modelo: 'volkswagen-gol',
  barrio: 'Pocitos',
  lugar: 'pocitos',
  variante: 'x',
  vende: 'mercadolibre',
  anio: '2015',
  anioDesde: '2015',
  anioHasta: '2020',
  servicio: 'implante',
  pieza: 'paragolpes',
}

const LOCAL_LINK_ONLY = (directory: Directory, name: string) =>
  !directory.local || directory.local.link.includes(name)

describe('the filters the assistant offers', () => {
  for (const [key, normalize] of Object.entries(NORMALIZERS) as Array<[DirectoryKey, Normalize]>) {
    const directory: Directory = DIRECTORIES_BY_KEY[key]
    const changes = (query: Record<string, unknown>, base: Record<string, unknown> = {}) =>
      JSON.stringify(normalize({ ...base, ...query })) !== JSON.stringify(normalize(base))

    it(`${key}: each value changes the search of its page`, () => {
      const ignored: string[] = []
      for (const [name, spec] of Object.entries(directory.filters)) {
        if (ELSEWHERE[key]?.includes(name) || !LOCAL_LINK_ONLY(directory, name)) continue
        const base = WITH[key]?.[name] ?? {}
        const values = Array.isArray(spec)
          ? spec
          : [OWN_SAMPLES[key]?.[name] ?? SAMPLES[name] ?? '50']
        for (const value of values)
          if (!changes({ [name]: value }, base)) ignored.push(`${name}=${value}`)
      }
      expect(ignored).toEqual([])
    })

    it(`${key}: two options of a filter are read together, or the filter says it takes one`, () => {
      const wrong: string[] = []
      for (const [name, spec] of Object.entries(directory.filters)) {
        if (ELSEWHERE[key]?.includes(name) || !LOCAL_LINK_ONLY(directory, name)) continue
        if (!Array.isArray(spec) || spec.length < 2) continue
        const read = (value?: string) =>
          JSON.stringify(normalize(value === undefined ? {} : { [name]: value }))
        const [one, two] = spec as string[]
        const both = read(`${one},${two}`)
        const together = ![read(), read(one), read(two)].includes(both)
        if (together === !!directory.single?.includes(name)) wrong.push(name)
      }
      expect(wrong).toEqual([])
    })

    it(`${key}: the shared arguments land on filters its page has`, () => {
      const ignored: string[] = []
      const check = (name: string | undefined, value: string) => {
        if (name && LOCAL_LINK_ONLY(directory, name) && !changes({ [name]: value }))
          ignored.push(`${name}=${value}`)
      }
      check(directory.text, 'prueba')
      check(
        directory.department?.key,
        directory.department?.as === 'slug' ? 'canelones' : 'Canelones'
      )
      check(directory.price?.min, '100')
      check(directory.price?.max, '90000')
      check(directory.pageKey, '2')
      expect(ignored).toEqual([])
    })

    it(`${key}: every order exists`, () => {
      const { sort } = directory
      if (!sort || !LOCAL_LINK_ONLY(directory, sort.key)) return
      // One of them may be the page's own default: that one reads the same as no order at all.
      const same = sort.values.filter(value => !changes({ [sort.key]: value }))
      expect(same.length).toBeLessThanOrEqual(1)
    })
  }
})

describe('lo que el MCP copia del sitio', () => {
  it('lee los mismos días en el texto de un descuento', () => {
    const texts = [
      'OCA los viernes',
      'de viernes a domingo',
      '20% los sábados y domingos',
      '15% con tarjetas de crédito',
      'todos los días',
      'lunes a domingo',
      'el domingo 15 de marzo',
      'viernes 20% y fin de semana 10%',
      'todos los días excepto lunes',
      '',
    ]
    for (const text of texts) expect(mcpWeekdays(text), text).toEqual(weekdaysNamedIn(text))
    expect(mcpWeekdays('de viernes a domingo')).toEqual([5, 6, 7])
  })

  it('suma la misma tasa postal a los couriers', () => {
    expect(POSTAL_SURCHARGE_PCT).toBe(POSTAL_SURCHARGE.ratePct)
  })
})
