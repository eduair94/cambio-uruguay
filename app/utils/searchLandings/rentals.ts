// `/alquileres-uruguay/<búsqueda>`: the rental directory with the department, the kind of home or the
// contract set. No page per neighbourhood: `/alquiler/<departamento>/<barrio>` already answers those.
// PURE module.
import { slugifyText } from '../longform'
import { propertyMacroZone } from '../propertyMacroZones'
import type { LandingPrices, SearchLanding } from './core'
import { bedroomPrices, neighborhoodPrices } from './housing'

const RENTALS = '/alquileres-uruguay'
const PITCH =
  ' de varios portales, con fotos, precio, gastos comunes y garantías. Filtrá por dormitorios, compará y abrí el aviso original.'

/** The Montevideo neighbourhoods with most rentals, for the «by neighbourhood» tables. */
const MONTEVIDEO = [
  ...['Cordón', 'Pocitos', 'Centro', 'La Blanqueada', 'Tres Cruces', 'Punta Carretas', 'Malvín'],
  ...['Buceo', 'Parque Batlle', 'Palermo', 'Parque Rodó', 'Aguada', 'Unión', 'Ciudad Vieja'],
  ...['Pocitos Nuevo', 'Prado', 'Barrio Sur', 'Jacinto Vera', 'La Comercial'],
].map(name => [name, `b:montevideo:${slugifyText(name)}`] as const)

const departmentLanding = (name: string): SearchLanding => ({
  path: `${RENTALS}/${slugifyText(name)}`,
  filters: { department: name },
  name: `Alquileres en ${name}`,
  title: `Alquileres en ${name}: casas y aptos`,
  lead: `Casas, apartamentos y otros alquileres publicados en el departamento de ${name}, de InfoCasas, Mercado Libre, Facebook Marketplace, El País y más portales.`,
  pitch: PITCH,
  noun: `alquileres en ${name}`,
  prices: bedroomPrices('alquiler', 'todas', `d:${slugifyText(name)}`, `alquileres en ${name}`),
})

/** Where people search «alquileres en …» and at least 20 homes were published on 25/12/2026. */
const DEPARTMENTS = [
  ...['Montevideo', 'Canelones', 'Maldonado', 'Salto', 'Colonia', 'Tacuarembó', 'Paysandú'],
  ...['Durazno', 'Rivera', 'Rocha', 'Soriano', 'San José', 'Florida', 'Cerro Largo', 'Lavalleja'],
  ...['Artigas', 'Treinta y Tres'],
] as const

const montevideo = (
  slug: string,
  name: string,
  title: string,
  filters: Record<string, string>,
  lead: string,
  prices?: LandingPrices,
  pitch = PITCH
): SearchLanding => ({
  path: `${RENTALS}/${slug}`,
  filters: { ...filters, department: 'Montevideo' },
  name,
  title,
  lead,
  pitch,
  noun: name.charAt(0).toLowerCase() + name.slice(1),
  prices,
})

const COASTAL = propertyMacroZone('ciudad-de-la-costa')!
const PUNTA = propertyMacroZone('punta-del-este')!

export const RENTAL_LANDINGS: readonly SearchLanding[] = Object.freeze([
  ...DEPARTMENTS.map(departmentLanding),
  montevideo(
    'apartamentos-en-montevideo',
    'Apartamentos en alquiler en Montevideo',
    'Apartamentos en alquiler en Montevideo',
    { type: 'apartamento' },
    'Todos los apartamentos en alquiler de Montevideo que publican los portales, sin repetir el mismo aviso.',
    neighborhoodPrices('alquiler', 'apartamento', 'any', 'apartamentos en alquiler', MONTEVIDEO)
  ),
  montevideo(
    'casas-en-montevideo',
    'Casas en alquiler en Montevideo',
    'Casas en alquiler en Montevideo',
    { type: 'casa' },
    'Casas en alquiler en todos los barrios de Montevideo. Muchas aceptan mascotas o tienen patio: están en los filtros.',
    bedroomPrices('alquiler', 'casa', 'd:montevideo', 'casas en alquiler en Montevideo')
  ),
  montevideo(
    'monoambientes-en-montevideo',
    'Monoambientes en alquiler en Montevideo',
    'Monoambientes en alquiler en Montevideo',
    { type: 'vivienda', bedrooms: '0' },
    'Viviendas de un solo ambiente en alquiler en Montevideo. Sumá los gastos comunes: en un monoambiente son una parte grande del total.',
    neighborhoodPrices('alquiler', 'apartamento', '0', 'monoambientes en alquiler', MONTEVIDEO)
  ),
  montevideo(
    '1-dormitorio-en-montevideo',
    'Alquileres de 1 dormitorio en Montevideo',
    'Alquileres de 1 dormitorio en Montevideo',
    { type: 'vivienda', bedrooms: '1', bedroomsExact: '1' },
    'Casas y apartamentos de un dormitorio, ni más ni menos, en alquiler en Montevideo.',
    neighborhoodPrices(
      'alquiler',
      'apartamento',
      '1',
      'apartamentos de 1 dormitorio en alquiler',
      MONTEVIDEO
    )
  ),
  montevideo(
    '2-dormitorios-en-montevideo',
    'Alquileres de 2 dormitorios en Montevideo',
    'Alquileres de 2 dormitorios, Montevideo',
    { type: 'vivienda', bedrooms: '2', bedroomsExact: '1' },
    'Casas y apartamentos de dos dormitorios, ni más ni menos, en alquiler en Montevideo.',
    neighborhoodPrices(
      'alquiler',
      'apartamento',
      '2',
      'apartamentos de 2 dormitorios en alquiler',
      MONTEVIDEO
    )
  ),
  {
    ...montevideo(
      'baratos-en-montevideo',
      'Alquileres baratos en Montevideo',
      'Alquileres baratos en Montevideo',
      { type: 'vivienda', priceMax: '20000', residencias: 'ocultar' },
      'Casas y apartamentos enteros de hasta $ 20.000 por mes en Montevideo, sin piezas ni residencias. El precio es sin gastos comunes: mirá el total de cada aviso.',
      undefined,
      ' de hasta $ 20.000 por mes: casas y apartamentos enteros, sin piezas ni residencias, con sus gastos comunes. De varios portales.'
    ),
    keywords: ['alquiler barato', 'alquileres baratos'],
  },
  montevideo(
    'habitaciones-en-montevideo',
    'Habitaciones y pensiones en Montevideo',
    'Habitaciones y pensiones en Montevideo',
    { residencias: 'solo' },
    'Piezas en alquiler, pensiones, residencias y casas compartidas publicadas en Montevideo. Preguntá qué incluye el precio: comida, limpieza, internet y si hay que pagar un depósito.',
    undefined,
    ': piezas, residencias y casas compartidas publicadas hoy, con precio, fotos y barrio. Filtrá por zona y abrí el aviso original.'
  ),
  montevideo(
    'residencias-estudiantiles-en-montevideo',
    'Residencias estudiantiles en Montevideo',
    'Residencias estudiantiles en Montevideo',
    { q: 'estudiantil', residencias: 'solo' },
    'Lugares publicados hoy en residencias estudiantiles de Montevideo: avisos que dicen «estudiantil» en el título o la descripción. Antes de reservar, pedí el reglamento y qué pasa si te vas antes de fin de año.',
    undefined,
    ' con lugar publicado hoy: precio por mes, fotos y barrio de cada una, de varios portales. Compará y abrí el aviso original.'
  ),
  {
    path: `${RENTALS}/dueno-directo`,
    filters: { type: 'vivienda', dueno: '1' },
    name: 'Alquileres dueño directo',
    title: 'Alquileres dueño directo en Uruguay',
    lead: 'Casas y apartamentos cuyo aviso dice que alquila el dueño, sin inmobiliaria. Lo declara quien publica: no transfieras una seña antes de ver la vivienda y comprobar que es suya.',
    pitch:
      ' según lo que declara cada aviso, sin comisión de inmobiliaria. Con fotos, precio y garantías que piden, de varios portales.',
    noun: 'alquileres de dueño directo en Uruguay',
  },
  {
    path: `${RENTALS}/anual-en-maldonado`,
    filters: { department: 'Maldonado', plazo: 'anual' },
    name: 'Alquiler anual en Maldonado',
    title: 'Alquiler anual en Maldonado',
    lead: 'Alquileres para vivir todo el año en Maldonado, San Carlos, Piriápolis y Punta del Este, sin los de temporada ni los invernales.',
    pitch:
      ' para vivir todo el año, sin los de temporada. Con fotos, precio en pesos o dólares, gastos comunes y garantías.',
    noun: 'alquileres anuales en Maldonado',
  },
  {
    path: `${RENTALS}/anual-en-punta-del-este`,
    filters: {
      department: 'Maldonado',
      neighborhoods: PUNTA.neighborhoods.join(','),
      plazo: 'anual',
    },
    name: 'Alquiler anual en Punta del Este',
    title: 'Alquiler anual en Punta del Este',
    lead: `Alquileres para vivir todo el año en Punta del Este, sin los de temporada. Incluye ${PUNTA.neighborhoods.filter(name => name !== PUNTA.name).join(', ')}.`,
    pitch:
      ' para vivir todo el año, sin los de temporada. Con fotos, precio en pesos o dólares, gastos comunes y garantías.',
    noun: 'alquileres anuales en Punta del Este',
  },
  {
    path: `${RENTALS}/casas-en-ciudad-de-la-costa`,
    filters: {
      department: 'Canelones',
      neighborhoods: COASTAL.neighborhoods.join(','),
      type: 'casa',
    },
    name: 'Casas en alquiler en Ciudad de la Costa',
    title: 'Casas en alquiler en Ciudad de la Costa',
    lead: `Casas en alquiler en ${COASTAL.neighborhoods.filter(name => name !== COASTAL.name).join(', ')} y el resto de Ciudad de la Costa.`,
    pitch: PITCH,
    noun: 'casas en alquiler en Ciudad de la Costa',
    prices: neighborhoodPrices(
      'alquiler',
      'casa',
      'any',
      'casas en alquiler',
      COASTAL.neighborhoods.map(name => [name, `b:canelones:${slugifyText(name)}`] as const)
    ),
  },
])
