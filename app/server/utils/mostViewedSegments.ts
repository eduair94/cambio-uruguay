// «Qué se mira más»: el nombre de cada valor que cuenta el job (classes/directoryviews/sources.ts) y el
// filtro del directorio que lo muestra. Un valor sin nombre conocido no se publica.
import { HECHAS_EN_UY_CATEGORIES } from '../../utils/appsHechasEnUruguay'
import { CAR_BODY_LABELS } from '../../utils/cars'
import { CAR_PART_PIECES } from '../../utils/carPartsTaxonomy'
import { COMPUTER_KIND_LABEL } from '../../utils/computadoras'
import { CORTACESPED_KIND_PLURAL, CORTACESPED_MOTOR_LABEL } from '../../utils/cortacesped'
import { EMPRENDIMIENTO_DEPARTAMENTOS, EMPRENDIMIENTO_RUBROS } from '../../utils/emprendimientos'
import { LAND_KINDS } from '../../utils/land'
import type { MostViewedKey, MostViewedPeriod } from '../../utils/mostViewed'
import { MOTO_DISPLACEMENT_BUCKETS } from '../../utils/motos'
import { STORE_RUBRO_LABELS } from '../../utils/storeDirectory'

type Query = Record<string, string>
interface Segment {
  title: string
  /** Sin nombre propio, el que trae el job (marcas, modelos, barrios). */
  label?: (value: string) => string | undefined
  query?: (value: string) => Query | null
}

const from = (labels: Readonly<Record<string, string>>) => (value: string) => labels[value]
const fromList =
  <T>(list: readonly T[], id: (item: T) => string, label: (item: T) => string) =>
  (value: string) => {
    const found = list.find(item => id(item) === value)
    return found && label(found)
  }
const as =
  (name: string) =>
  (value: string): Query => ({ [name]: value })

const thousands = (value: string) => Number(value).toLocaleString('es-UY')
/** «10000-15000» y «50000-» (de ahí para arriba). */
const price = (
  sign: 'US$' | '$',
  min: string,
  max: string,
  extra: Query = {}
): Pick<Segment, 'title' | 'label' | 'query'> => ({
  title: 'Precio',
  label: value => {
    const [low, high] = value.split('-')
    if (!high) return `Más de ${sign} ${thousands(low!)}`
    return low === '0'
      ? `Hasta ${sign} ${thousands(high)}`
      : `${sign} ${thousands(low!)} a ${thousands(high)}`
  },
  query: value => {
    const [low, high] = value.split('-')
    return {
      ...extra,
      ...(low && low !== '0' ? { [min]: low } : {}),
      ...(high ? { [max]: high } : {}),
    }
  },
})

const zone: Segment = {
  title: 'Barrio o zona',
  query: value => {
    const [department, neighborhood] = value.split('|')
    return { department: department!, neighborhood: neighborhood! }
  },
}
const rooms = (query: (value: string) => Query | null): Segment => ({
  title: 'Dormitorios',
  label: value =>
    value === '0'
      ? 'Monoambiente'
      : value === '1'
        ? '1 dormitorio'
        : value === '4'
          ? '4 dormitorios o más'
          : `${value} dormitorios`,
  query,
})
const brand = (name: string | null): Segment => ({
  title: 'Marca',
  ...(name ? { query: as(name) } : {}),
})
const condition = (name: string): Segment => ({
  title: 'Nuevo o usado',
  label: from({ new: 'Nuevo', used: 'Usado' }),
  query: value => ({ [name]: value === 'new' ? 'nuevo' : 'usado' }),
})
const DEPARTMENTS = fromList(
  EMPRENDIMIENTO_DEPARTAMENTOS,
  item => item.slug,
  item => item.label
)

/** En el orden en que se muestran. */
export const MOST_VIEWED_SEGMENTS: Readonly<
  Record<MostViewedKey, Readonly<Record<string, Segment>>>
> = {
  autos: {
    modelo: { title: 'Modelo', query: as('model') },
    marca: brand('brand'),
    precio: price('US$', 'priceMin', 'priceMax'),
    carroceria: { title: 'Tipo de auto', label: from(CAR_BODY_LABELS), query: as('body') },
  },
  motos: {
    marca: brand('marca'),
    cilindrada: {
      title: 'Cilindrada',
      label: fromList(
        MOTO_DISPLACEMENT_BUCKETS,
        item => item.id,
        item => item.label
      ),
      query: as('cilindrada'),
    },
    precio: price('US$', 'precioMinUsd', 'precioMaxUsd'),
  },
  alquileres: {
    zona: zone,
    precio: price('$', 'priceMin', 'priceMax'),
    dormitorios: rooms(value =>
      value === '4' ? { bedrooms: '4' } : { bedrooms: value, bedroomsExact: '1' }
    ),
  },
  viviendas: {
    zona: zone,
    precio: price('US$', 'minPrice', 'maxPrice', { currency: 'USD' }),
    tipo: {
      title: 'Casa o apartamento',
      label: from({ casa: 'Casa', apartamento: 'Apartamento' }),
      query: as('type'),
    },
    // El filtro de ventas es exacto: «4 o más» no tiene uno.
    dormitorios: rooms(value => (value === '4' ? null : { bedrooms: value })),
  },
  terrenos: {
    zona: { title: 'Zona', query: as('zona') },
    precio: price('US$', 'preciomin', 'preciomax'),
    tipo: {
      title: 'Terreno, chacra o campo',
      label: fromList(
        LAND_KINDS,
        item => item.id,
        item => item.plural
      ),
      query: as('tipo'),
    },
  },
  computadoras: {
    tipo: {
      title: 'Tipo',
      label: from(COMPUTER_KIND_LABEL),
      query: as('tipo'),
    },
    linea: { title: 'Línea', query: as('linea') },
    precio: price('US$', 'precioMinUsd', 'precioMaxUsd'),
  },
  equipar: {
    categoria: { title: 'Producto', query: as('categoria') },
    marca: brand('marca'),
    estado: condition('condicion'),
  },
  monopatines: { marca: brand('marca'), estado: condition('condicion') },
  bicicletas: { marca: brand('marca'), estado: condition('condicion') },
  cortadoras: {
    tipo: { title: 'Tipo', label: from(CORTACESPED_KIND_PLURAL), query: as('tipo') },
    marca: brand('marca'),
    motor: { title: 'Motor', label: from(CORTACESPED_MOTOR_LABEL), query: as('motor') },
  },
  repuestos: {
    marca: brand('marca'),
    pieza: {
      title: 'Pieza',
      label: fromList(
        CAR_PART_PIECES,
        item => item.slug,
        item => item.label
      ),
      query: as('pieza'),
    },
  },
  celulares: { marca: brand(null) },
  sillas: {
    categoria: {
      title: 'Tipo de silla',
      label: from({
        gaming: 'Gamer',
        ergonomic: 'Ergonómicas',
        operative: 'Operativas',
        executive: 'Ejecutivas',
      }),
    },
  },
  tiendas: { rubro: { title: 'Rubro', label: from(STORE_RUBRO_LABELS) } },
  inmobiliarias: {},
  emprendimientos: {
    rubro: {
      title: 'Rubro',
      label: fromList(
        EMPRENDIMIENTO_RUBROS,
        item => item.slug,
        item => item.label
      ),
      query: as('rubro'),
    },
    departamento: { title: 'Departamento', label: DEPARTMENTS, query: as('depto') },
  },
  apps: {
    categoria: {
      title: 'Tipo de app',
      label: fromList(
        HECHAS_EN_UY_CATEGORIES,
        item => item.id,
        item => item.label
      ),
    },
  },
  residenciales: { departamento: { title: 'Departamento', label: value => value } },
}

interface StoredSegment {
  dim: string
  rows: Array<{
    value: string
    label?: string
    visits: number
    visitsPct: number
    listedPct: number
  }>
}

export function segmentsOf(
  key: MostViewedKey,
  stored: readonly StoredSegment[]
): MostViewedPeriod['segments'] {
  return Object.entries(MOST_VIEWED_SEGMENTS[key]).flatMap(([dim, segment]) => {
    const rows = (stored.find(item => item.dim === dim)?.rows ?? []).flatMap(row => {
      const label = segment.label ? segment.label(row.value) : row.label
      if (!label) return []
      const { visits, visitsPct, listedPct } = row
      return [{ label, query: segment.query?.(row.value) ?? null, visits, visitsPct, listedPct }]
    })
    return rows.length > 1 ? [{ dim, title: segment.title, rows }] : []
  })
}
