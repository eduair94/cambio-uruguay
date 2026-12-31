import { describe, expect, it } from 'vitest'
import {
  carsQueryParams,
  CAR_SORTS,
  CAR_TRACKED_VALUES,
  normalizeCarsQuery,
} from '../../utils/cars'
import {
  computerNormalizeQuery,
  computerQueryParams,
  COMPUTER_SORTS,
  COMPUTER_TRACKED_VALUES,
} from '../../utils/computadoras'
import {
  CONTENEDOR_TRACKED_SORTS,
  CONTENEDOR_TRACKED_VALUES,
  contenedorNormalize,
  contenedorParams,
} from '../../utils/contenedores'
import {
  DEPOSITO_PARAMS,
  DEPOSITO_TRACKED_SORTS,
  DEPOSITO_TRACKED_VALUES,
  depositoNormalize,
  depositoParams,
} from '../../utils/depositos'
import {
  cortacespedNormalizeQuery,
  cortacespedQueryParams,
  CORTACESPED_TRACKED_SORTS,
  CORTACESPED_TRACKED_VALUES,
} from '../../utils/cortacesped'
import {
  pcOffersParams,
  pcOffersQuery,
  PC_OFFER_SORTS,
  PC_OFFER_TRACKED_VALUES,
} from '../../utils/pcOffers'
import {
  phoneNormalizeQuery,
  phoneQueryParams,
  PHONE_SORTS,
  PHONE_TRACKED_VALUES,
} from '../../utils/phoneDirectory'
import {
  SOLAR_EQ_TRACKED_SORTS,
  SOLAR_EQ_TRACKED_VALUES,
  solarEquipmentNormalize,
  solarEquipmentParams,
} from '../../utils/solarEquipment'
import {
  carPartsNormalizeQuery,
  carPartsQueryParams,
  CAR_PARTS_TRACKED_SORTS,
  CAR_PARTS_TRACKED_VALUES,
} from '../../utils/carPartsDirectory'
import { trackedValue } from '../../utils/directoryFilterTracking'
import {
  motoNormalizeQuery,
  motoQueryParams,
  MOTO_SORTS,
  MOTO_TRACKED_VALUES,
} from '../../utils/motos'
import {
  normalizePropertySalesQuery,
  propertySalesQueryToParams,
  PROPERTY_SALES_TRACKED_SORTS,
  PROPERTY_SALES_TRACKED_VALUES,
} from '../../utils/propertySales'
import {
  normalizeRentalQuery,
  rentalQueryToParams,
  RENTAL_TRACKED_SORTS,
  RENTAL_TRACKED_VALUES,
} from '../../utils/rentals'
import {
  TECNOLOGIA_CATEGORIES,
  TECNOLOGIA_TRACKED_SORTS,
  TECNOLOGIA_TRACKED_VALUES,
  tecnologiaNormalizeQuery,
  tecnologiaQueryParams,
} from '../../utils/tecnologia'

// Lo que cada directorio deja viajar a GA4 además del nombre del filtro: opciones de listas fijas.
// Cada valor declarado tiene que ser uno que la consulta acepta y escribe en la URL tal cual, con el
// mismo nombre de parámetro; si no, el evento hablaría de un valor que la página no usa.
type Directory = {
  name: string
  values: Readonly<Record<string, readonly string[]>>
  sorts: readonly string[]
  sortParam: string
  /** Un orden que es el de por defecto de su propio filtro: la URL lleva el filtro y no el orden. */
  sortAsFilter?: Readonly<Record<string, string>>
  /** Los parámetros que el visitante escribe o que salen de los datos: nunca con valor. */
  free: readonly string[]
  roundTrip: (input: Record<string, unknown>) => Record<string, string>
}

const DIRECTORIES: Directory[] = [
  {
    name: 'alquileres',
    free: ['q', 'department', 'neighborhood', 'neighborhoods', 'agency', 'sinPalabras', 'priceMax'],
    values: RENTAL_TRACKED_VALUES,
    sorts: RENTAL_TRACKED_SORTS,
    sortParam: 'sort',
    // `distancia` sólo vale con un punto de referencia.
    roundTrip: input =>
      rentalQueryToParams(normalizeRentalQuery({ refLat: -34.9, refLng: -56.16, ...input }), {
        includeReference: false,
      }),
  },
  {
    name: 'ventas',
    free: ['q', 'department', 'locality', 'neighborhood', 'agency', 'seller', 'minPrice'],
    values: PROPERTY_SALES_TRACKED_VALUES,
    sorts: PROPERTY_SALES_TRACKED_SORTS,
    sortParam: 'sort',
    sortAsFilter: { rent_deal: 'rentDeal', presale_gap: 'presale' },
    roundTrip: input => propertySalesQueryToParams(normalizePropertySalesQuery(input)),
  },
  {
    name: 'autos',
    free: ['q', 'brand', 'model', 'priceMax', 'kmMax'],
    values: CAR_TRACKED_VALUES,
    sorts: CAR_SORTS,
    sortParam: 'sort',
    roundTrip: input => carsQueryParams(normalizeCarsQuery(input)),
  },
  {
    name: 'motos',
    free: ['q', 'marca', 'modelo', 'departamento', 'precioMaxUsd'],
    values: MOTO_TRACKED_VALUES,
    sorts: MOTO_SORTS,
    sortParam: 'sort',
    roundTrip: input => motoQueryParams(motoNormalizeQuery(input)),
  },
  {
    name: 'computadoras',
    free: ['q', 'familia', 'linea', 'marcaEquipo', 'departamento', 'procesador', 'placa'],
    values: COMPUTER_TRACKED_VALUES,
    sorts: COMPUTER_SORTS,
    sortParam: 'orden',
    // `juegoNivel` sólo dice algo de un juego elegido.
    roundTrip: input =>
      computerQueryParams(computerNormalizeQuery({ juego: 'elden-ring', ...input })),
  },
  {
    name: 'componentes',
    free: ['q', 'modelo', 'vende', 'precioMinUsd', 'precioMaxUsd'],
    values: PC_OFFER_TRACKED_VALUES,
    sorts: PC_OFFER_SORTS,
    sortParam: 'orden',
    roundTrip: input => pcOffersParams(pcOffersQuery(input)),
  },
  {
    name: 'cortacesped',
    free: ['q', 'marca', 'motorMarca', 'vendedor', 'departamento', 'precioMaxUsd'],
    values: CORTACESPED_TRACKED_VALUES,
    sorts: CORTACESPED_TRACKED_SORTS,
    sortParam: 'orden',
    roundTrip: input => cortacespedQueryParams(cortacespedNormalizeQuery(input)),
  },
  {
    name: 'celulares',
    free: ['q', 'marca', 'modelo', 'precioMin', 'precioMax'],
    values: PHONE_TRACKED_VALUES,
    sorts: PHONE_SORTS,
    sortParam: 'orden',
    roundTrip: input => phoneQueryParams(phoneNormalizeQuery(input)),
  },
  {
    name: 'tecnologia',
    free: ['q', 'modelo', 'marca', 'vendedor', 'departamento', 'precioMin', 'precioMax'],
    values: TECNOLOGIA_TRACKED_VALUES,
    sorts: TECNOLOGIA_TRACKED_SORTS,
    sortParam: 'orden',
    // Each value belongs to the directories that have the filter: any of the six may accept it.
    roundTrip: input =>
      Object.assign(
        {},
        ...TECNOLOGIA_CATEGORIES.map(category =>
          tecnologiaQueryParams(tecnologiaNormalizeQuery(input, category))
        )
      ),
  },
  {
    name: 'contenedores',
    free: ['q', 'departamento', 'precioMinUsd', 'precioMaxUsd', 'm2Min', 'm2Max'],
    values: CONTENEDOR_TRACKED_VALUES,
    sorts: CONTENEDOR_TRACKED_SORTS,
    sortParam: 'orden',
    roundTrip: input => contenedorParams(contenedorNormalize(input)),
  },
  {
    name: 'depositos',
    free: DEPOSITO_PARAMS.filter(
      name => !(name in DEPOSITO_TRACKED_VALUES) && !['orden', 'pagina'].includes(name)
    ),
    values: DEPOSITO_TRACKED_VALUES,
    sorts: DEPOSITO_TRACKED_SORTS,
    sortParam: 'orden',
    roundTrip: input => depositoParams(depositoNormalize(input)),
  },
  {
    name: 'solar',
    free: ['q', 'marca', 'precioMinUsd', 'precioMaxUsd'],
    values: SOLAR_EQ_TRACKED_VALUES,
    sorts: SOLAR_EQ_TRACKED_SORTS,
    sortParam: 'orden',
    roundTrip: input => solarEquipmentParams(solarEquipmentNormalize(input)),
  },
  {
    name: 'repuestos',
    free: ['q', 'marca', 'modelo', 'anio', 'precioMax'],
    values: CAR_PARTS_TRACKED_VALUES,
    sorts: CAR_PARTS_TRACKED_SORTS,
    sortParam: 'orden',
    roundTrip: input => carPartsQueryParams(carPartsNormalizeQuery(input)),
  },
]

// Un tipo solo se escribe `type`; dos o más, `types`.
const LIST_ONLY = new Set(['alquileres:types'])

describe.each(DIRECTORIES)(
  '$name',
  ({ name, values, sorts, sortParam, sortAsFilter, free, roundTrip }) => {
    it('cada valor declarado es una opción que la consulta acepta tal cual', () => {
      for (const [param, options] of Object.entries(values)) {
        expect(options.length, `${name}.${param} sin opciones`).toBeGreaterThan(0)
        if (LIST_ONLY.has(`${name}:${param}`)) {
          const pair = [...options].sort().slice(0, 2).join(',')
          expect(roundTrip({ [param]: pair })[param], `${name}.${param}=${pair}`).toBe(pair)
          continue
        }
        for (const option of options)
          expect(roundTrip({ [param]: option })[param], `${name}.${param}=${option}`).toBe(option)
      }
    })

    it('cada orden declarado es uno que la consulta acepta', () => {
      const fallback = roundTrip({})[sortParam]
      expect(fallback, 'el orden por defecto no va en la URL').toBeUndefined()
      const accepted = sorts.filter(sort => roundTrip({ [sortParam]: sort })[sortParam] === sort)
      const asFilter = Object.entries(sortAsFilter ?? {})
      for (const [sort, param] of asFilter) {
        expect(sorts).toContain(sort)
        expect(roundTrip({ [sortParam]: sort }), sort).toEqual({ [param]: '1' })
      }
      // Todos menos el de por defecto, que no se escribe.
      expect(accepted.length).toBe(sorts.length - 1 - asFilter.length)
    })

    it('no deja viajar texto libre, precios ni lugares escritos a mano', () => {
      for (const param of free) expect(Object.keys(values), `${name}.${param}`).not.toContain(param)
    })
  }
)

describe('trackedValue', () => {
  const allowed = ['nafta', 'diesel', 'hibrido']

  it('una opción de la lista viaja tal cual', () => {
    expect(trackedValue(allowed, 'nafta')).toBe('nafta')
    expect(trackedValue(['4', '6'], 6)).toBe('6')
  })

  it('una lista viaja separada por coma si todas sus partes son opciones', () => {
    expect(trackedValue(allowed, 'diesel,nafta')).toBe('diesel,nafta')
    expect(trackedValue(allowed, ['diesel', 'nafta'])).toBe('diesel,nafta')
    expect(trackedValue(allowed, 'diesel,Pocitos')).toBeUndefined()
  })

  it('sin lista, vacío o pasado de 100 caracteres no viaja', () => {
    expect(trackedValue(undefined, 'nafta')).toBeUndefined()
    expect(trackedValue(allowed, '')).toBeUndefined()
    expect(trackedValue(allowed, [])).toBeUndefined()
    const long = Array.from({ length: 40 }, (_, n) => `opcion${n}`)
    expect(trackedValue(long, long.join(','))).toBeUndefined()
  })
})
