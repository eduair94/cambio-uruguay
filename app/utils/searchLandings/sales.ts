// `/casas-en-venta/<zona>` and `/apartamentos-en-venta/<zona>`: `/venta-viviendas-uruguay` with the
// type and the place set. Which places: monthly searches in Uruguay (DataForSEO, 25/12/2026) and at
// least 15 adverts that day. PURE module.
import { slugifyText } from '../longform'
import { propertyMacroZone } from '../propertyMacroZones'
import { PRESALE_PATH } from '../presale'
import { RENT_DEALS_PATH } from '../propertySales'
import type { SearchLanding } from './core'
import { bedroomPrices, neighborhoodPrices } from './housing'

export const HOUSES_PATH = '/casas-en-venta'
export const APARTMENTS_PATH = '/apartamentos-en-venta'

type SaleType = 'casa' | 'apartamento'
const TYPE = {
  casa: { path: HOUSES_PATH, plural: 'Casas', noun: 'casas' },
  apartamento: { path: APARTMENTS_PATH, plural: 'Apartamentos', noun: 'apartamentos' },
} as const

const PITCH =
  ', con fotos, precio en dólares, metros y gastos comunes. Avisos de InfoCasas y Casasweb en un solo buscador, con mapa.'

interface Place {
  readonly name: string
  readonly department: string
  /** A neighbourhood or town of the catalogue; without it, the whole department. */
  readonly neighborhood?: string
  /** A zone of `propertyMacroZones`. */
  readonly zone?: string
}

/** The Montevideo neighbourhoods and the towns are published under the name people search. */
const neighborhood = (name: string, department = 'Montevideo'): Place => ({
  name,
  department,
  neighborhood: name,
})
const department = (name: string): Place => ({ name, department: name })
const zone = (id: string): Place => {
  const found = propertyMacroZone(id)!
  return { name: found.name, department: found.department, zone: id }
}

function placeLanding(type: SaleType, place: Place): SearchLanding {
  const { path, plural, noun: kind } = TYPE[type]
  const noun = `${kind} en venta en ${place.name}`
  const depSlug = slugifyText(place.department)
  const macro = propertyMacroZone(place.zone)
  const where = macro
    ? `${place.name} incluye acá ${macro.neighborhoods.filter(name => name !== place.name).join(', ')}.`
    : place.neighborhood
      ? `${place.neighborhood}, ${place.department}.`
      : `Todo el departamento de ${place.name}: elegí el barrio o la localidad en los filtros.`
  return {
    path: `${path}/${slugifyText(place.name)}`,
    filters: {
      department: place.department,
      ...(place.zone && { zone: place.zone }),
      ...(place.neighborhood && { neighborhood: place.neighborhood }),
      type,
    },
    name: `${plural} en venta en ${place.name}`,
    title: `${plural} en venta en ${place.name}`,
    lead: `${plural} publicadas por inmobiliarias y dueños en InfoCasas y Casasweb. ${where}`.replace(
      'Apartamentos publicadas',
      'Apartamentos publicados'
    ),
    pitch: PITCH,
    noun,
    prices: macro
      ? neighborhoodPrices(
          'venta',
          type,
          'any',
          `${kind} en venta`,
          macro.neighborhoods.map(name => [name, `b:${depSlug}:${slugifyText(name)}`] as const)
        )
      : bedroomPrices(
          'venta',
          type,
          place.neighborhood ? `b:${depSlug}:${slugifyText(place.neighborhood)}` : `d:${depSlug}`,
          noun
        ),
  }
}

/** The directory with only its opportunities to buy and rent out (classes/propertyyield/deals.ts). */
export const RENT_DEALS_LANDING: SearchLanding = Object.freeze({
  path: RENT_DEALS_PATH,
  filters: { rentDeal: '1' },
  name: 'Oportunidades de compra para alquilar',
  title: 'Oportunidades de compra para alquilar',
  lead: 'Casas y apartamentos en venta que, alquilados, dejan más que lo usual en su zona, aun con el alquiler más bajo que estimamos.',
  pitch:
    ', ordenadas por lo que dejan al año después de gastos. Con el alquiler estimado, los avisos parecidos y qué revisar antes de comprar.',
  noun: 'viviendas para comprar y alquilar',
})

/** Flats sold before they are built (classes/propertyyield/presale.ts). */
export const PRESALE_LANDING: SearchLanding = Object.freeze({
  path: PRESALE_PATH,
  filters: { type: 'apartamento', presale: '1' },
  name: 'Apartamentos en pozo',
  title: 'Apartamentos en pozo en Uruguay',
  lead: 'Cada apartamento en pozo o en construcción, contra uno terminado parecido: cuánto más o menos pide, cuándo se entrega y qué dejaría alquilado.',
  pitch:
    ', con la fecha de entrega, los gastos de ocupación y la diferencia con uno terminado parecido. Avisos de InfoCasas y Casasweb.',
  noun: 'apartamentos en pozo en Uruguay',
})

/** Cheap homes, by a ceiling the page says out loud. */
const CHEAP_USD = 100_000

/** The whole country: the parent address of the family. */
const countryLanding = (type: SaleType): SearchLanding => {
  const { path, plural, noun } = TYPE[type]
  return {
    path,
    filters: { type },
    name: `${plural} en venta en Uruguay`,
    title: `${plural} en venta en Uruguay`,
    lead: `Todas las ${noun} en venta que publican InfoCasas y Casasweb en Uruguay. Elegí el departamento, el barrio y el precio en los filtros.`.replace(
      'Todas las apartamentos',
      'Todos los apartamentos'
    ),
    pitch: PITCH,
    noun: `${noun} en venta en Uruguay`,
    prices: bedroomPrices('venta', type, 'uy', `${noun} en venta en Uruguay`),
    keywords: [`${noun} en venta`, `${type} en venta`, `comprar ${type}`],
  }
}

export const HOUSE_LANDINGS: readonly SearchLanding[] = Object.freeze([
  countryLanding('casa'),
  ...[
    department('Montevideo'),
    zone('ciudad-de-la-costa'),
    zone('punta-del-este'),
    neighborhood('Piriápolis', 'Maldonado'),
    department('Maldonado'),
    zone('atlantida'),
    neighborhood('Malvín'),
    neighborhood('Prado'),
    neighborhood('Pocitos'),
    neighborhood('Buceo'),
    neighborhood('Carrasco'),
    neighborhood('Parque Batlle'),
    neighborhood('La Blanqueada'),
    neighborhood('Punta Gorda'),
    neighborhood('Punta Carretas'),
    zone('parque-del-plata'),
    zone('costa-de-oro'),
    neighborhood('Colonia del Sacramento', 'Colonia'),
    neighborhood('Las Piedras', 'Canelones'),
    department('Paysandú'),
    neighborhood('Solymar', 'Canelones'),
    neighborhood('Pando', 'Canelones'),
    department('Canelones'),
    department('Rocha'),
    department('Salto'),
    neighborhood('El Pinar', 'Canelones'),
    neighborhood('San Carlos', 'Maldonado'),
    neighborhood('Sayago'),
    department('Tacuarembó'),
    neighborhood('Colón'),
    neighborhood('Parque Rodó'),
    neighborhood('San Luis', 'Canelones'),
    neighborhood('Shangrilá', 'Canelones'),
    department('Colonia'),
    department('Florida'),
    department('San José'),
  ].map(place => placeLanding('casa', place)),
  {
    path: `${HOUSES_PATH}/baratas-en-montevideo`,
    filters: { department: 'Montevideo', type: 'casa', maxPrice: String(CHEAP_USD) },
    name: 'Casas baratas en venta en Montevideo',
    title: 'Casas baratas en venta en Montevideo',
    lead: 'Casas de Montevideo que piden hasta US$ 100.000. A este precio muchas son para reciclar o comparten padrón: leé el aviso entero antes de comparar.',
    pitch: ` hasta US$ 100.000, con fotos, barrio, metros y si es a reciclar. Avisos de InfoCasas y Casasweb en un solo buscador.`,
    noun: 'casas en venta en Montevideo',
    prices: neighborhoodPrices(
      'venta',
      'casa',
      'any',
      'casas en venta',
      [
        ...['Cerro', 'Casavalle', 'Peñarol', 'Colón', 'La Teja', 'Sayago', 'Maroñas', 'Belvedere'],
        ...['Paso de la Arena', 'Nuevo París', 'Cerrito', 'Unión', 'Piedras Blancas'],
      ].map(name => [name, `b:montevideo:${slugifyText(name)}`] as const)
    ),
  },
  {
    path: `${HOUSES_PATH}/dueno-directo`,
    filters: { type: 'casa', owner: '1' },
    name: 'Casas en venta dueño directo',
    title: 'Casas en venta dueño directo en Uruguay',
    lead: 'Casas cuyo aviso dice que vende el dueño, sin inmobiliaria. Lo declara el vendedor: pedí la cédula y el título antes de señar.',
    pitch:
      ' de dueño directo, sin comisión de inmobiliaria, según lo que declara cada aviso. Con fotos, precio en dólares y metros.',
    noun: 'casas en venta en Uruguay',
  },
])

export const APARTMENT_LANDINGS: readonly SearchLanding[] = Object.freeze([
  countryLanding('apartamento'),
  ...[
    department('Montevideo'),
    zone('punta-del-este'),
    neighborhood('Pocitos'),
    neighborhood('Punta Carretas'),
    neighborhood('Piriápolis', 'Maldonado'),
    neighborhood('Malvín'),
    department('Maldonado'),
    neighborhood('Parque Batlle'),
    neighborhood('Prado'),
    neighborhood('Centro'),
    neighborhood('Cordón'),
    neighborhood('Buceo'),
    neighborhood('La Blanqueada'),
    neighborhood('Parque Rodó'),
    neighborhood('Tres Cruces'),
    neighborhood('Carrasco'),
  ].map(place => placeLanding('apartamento', place)),
  {
    path: `${APARTMENTS_PATH}/monoambientes-en-montevideo`,
    filters: { department: 'Montevideo', type: 'apartamento', bedrooms: '0' },
    name: 'Monoambientes en venta en Montevideo',
    title: 'Monoambientes en venta en Montevideo',
    lead: 'Apartamentos de un solo ambiente en venta en todo Montevideo. Compará los gastos comunes además del precio: en un monoambiente pesan más.',
    pitch: PITCH,
    noun: 'monoambientes en venta en Montevideo',
    prices: neighborhoodPrices(
      'venta',
      'apartamento',
      '0',
      'monoambientes en venta',
      [
        ...['Cordón', 'Centro', 'Tres Cruces', 'La Blanqueada', 'Pocitos', 'Pocitos Nuevo'],
        ...['Parque Rodó', 'Palermo', 'Barrio Sur', 'Aguada', 'Parque Batlle', 'Buceo', 'Malvín'],
        ...['Punta Carretas', 'Ciudad Vieja', 'La Comercial', 'Jacinto Vera', 'Unión'],
      ].map(name => [name, `b:montevideo:${slugifyText(name)}`] as const)
    ),
  },
  {
    path: `${APARTMENTS_PATH}/dueno-directo`,
    filters: { type: 'apartamento', owner: '1' },
    name: 'Apartamentos en venta dueño directo',
    title: 'Apartamentos en venta dueño directo',
    lead: 'Apartamentos cuyo aviso dice que vende el dueño, sin inmobiliaria. Lo declara el vendedor: pedí la cédula y el título antes de señar.',
    pitch:
      ' de dueño directo, sin comisión de inmobiliaria, según lo que declara cada aviso. Con fotos, precio en dólares y metros.',
    noun: 'apartamentos en venta en Uruguay',
  },
])
