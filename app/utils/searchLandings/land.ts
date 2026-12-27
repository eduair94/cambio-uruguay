// `/terrenos-en-venta/<zona>`, `/chacras-en-venta` and `/campos-en-venta`: `/terrenos-en-venta-uruguay`
// with the kind and the place set. Which ones: 50 or more searches a month in Uruguay (DataForSEO,
// 26/12/2026) and at least 15 adverts that day; the table is in docs/app/PAGINAS_DE_BUSQUEDA.md.
//
// Each lead says what to look at in THAT place. What it states about a place comes from its adverts or
// from a public document; what we could not check is written as a question to ask. PURE module.
import { slugifyText } from '../longform'
import type { SearchLanding } from './core'

const LANDINGS_PATH = '/terrenos-en-venta'

const PITCH =
  ', con mapa, precio por m² y lotes parecidos para comparar. Avisos de InfoCasas y Casasweb.'
const PITCH_HECTARES =
  ', con mapa, hectáreas y precio por hectárea para comparar. Avisos de InfoCasas y Casasweb.'

type Filters = Readonly<Record<string, string>>

/** Building land somewhere: `/terrenos-en-venta/<slug of the name>`. */
const place = (name: string, filters: Filters, lead: string): SearchLanding => ({
  path: `${LANDINGS_PATH}/${slugifyText(name)}`,
  filters: { ...filters, tipo: 'terreno' },
  name: `Terrenos en venta en ${name}`,
  title: `Terrenos en venta en ${name}`,
  lead,
  pitch: PITCH,
  noun: `terrenos en venta en ${name}`,
})
const department = (name: string, lead: string) => place(name, { departamento: name }, lead)
/** `key` is a zone of the catalogue (`rows[].zones`): it brings the places inside it. */
const zone = (name: string, key: string, lead: string) => place(name, { zona: key }, lead)

/** «Costa de Oro» is not a zone of the catalogue: its resorts with most adverts. A search takes
 * twelve zones at most, in this order (`multiFilterLike`). */
const COSTA_DE_ORO = [
  'canelones/atlantida-sur',
  'canelones/balneario-argentino',
  'canelones/bello-horizonte',
  'canelones/jaureguiberry',
  'canelones/la-floresta',
  'canelones/los-titanes',
  'canelones/neptunia',
  'canelones/parque-del-plata-norte',
  'canelones/parque-del-plata-sur',
  'canelones/salinas',
  'canelones/san-luis',
  'canelones/santa-ana',
]

const CHACRAS: SearchLanding = {
  path: '/chacras-en-venta',
  filters: { tipo: 'chacra' },
  name: 'Chacras en venta en Uruguay',
  title: 'Chacras en venta en Uruguay',
  lead: 'Compará por hectárea y no por precio total. Como regla, el suelo rural no se divide en fracciones de menos de 5 hectáreas (3 en Montevideo, Canelones, San José, Maldonado y Colonia): si te ofrecen menos, pedí el plano inscripto y el número de padrón propio.',
  pitch: PITCH_HECTARES,
  noun: 'chacras en venta en Uruguay',
}

const CAMPOS: SearchLanding = {
  path: '/campos-en-venta',
  filters: { tipo: 'campo' },
  name: 'Campos en venta en Uruguay',
  title: 'Campos en venta en Uruguay',
  lead: 'El precio por hectárea depende sobre todo del suelo: pedí el índice CONEAT del padrón y comparalo con campos de índice parecido. Después mirá el agua, los alambrados, el camino de acceso y si hay un arrendamiento vigente.',
  pitch: PITCH_HECTARES,
  noun: 'campos en venta en Uruguay',
}

export const LAND_LANDINGS: readonly SearchLanding[] = Object.freeze([
  CHACRAS,
  CAMPOS,
  department(
    'Montevideo',
    'En Montevideo un lote cambia mucho de precio por metro según el barrio y lo que se puede levantar: preguntá la altura y los retiros de ese padrón. Muchos avisos traen algo construido, así que sumá la demolición.'
  ),
  department(
    'Maldonado',
    'De Piriápolis a José Ignacio el metro cambia varias veces de precio: elegí primero el balneario. Una parte son lotes en barrios privados, con gastos comunes todos los meses, y el mismo terreno suele estar en varias inmobiliarias.'
  ),
  department(
    'Canelones',
    'Acá conviven Ciudad de la Costa, las ciudades del interior y la Costa de Oro, con precios que no se comparan entre sí. Mirá si el lote está en un barrio privado, que suma gastos comunes, y qué servicios pasan por la calle.'
  ),
  department(
    'Rocha',
    'Junta la ciudad de Rocha con los balnearios. Pocos avisos de la costa dicen si el lote tiene agua de OSE y luz de UTE en la calle: preguntalo antes de comparar precios, porque acercar los servicios se paga aparte.'
  ),
  department(
    'Paysandú',
    'Muchos son lotes en cuotas: pedí la entrega, la moneda y el momento de la escritura. Cerca del río Uruguay y de los arroyos mirá el mapa de inundación de la ciudad antes de señar.'
  ),
  department(
    'Colonia',
    'Los avisos se concentran en Colonia del Sacramento y Carmelo. Una parte son lotes en barrios privados: preguntá los gastos comunes y qué exige el reglamento para construir.'
  ),
  zone(
    'Ciudad de la Costa',
    'canelones/ciudad-de-la-costa',
    'Incluye Solymar, El Pinar, Lagomar, Shangrilá y los barrios privados de la zona, que cobran gastos comunes. Preguntá si el saneamiento pasa por esa cuadra y cómo desagua la calle cuando llueve.'
  ),
  zone(
    'Punta del Diablo',
    'rocha/punta-del-diablo',
    'El saneamiento suele resolverse dentro del propio lote y hay fraccionamientos sobre dunas: preguntá qué permite la Intendencia en ese padrón. Pocos avisos dicen si hay agua y luz en la calle.'
  ),
  zone(
    'Piriápolis',
    'maldonado/piriapolis',
    'Incluye los balnearios vecinos, de Solís y Bella Vista a Punta Colorada y Punta Negra. Entre los cerros mirá la pendiente: un lote inclinado encarece los cimientos y la entrada del auto.'
  ),
  zone(
    'Punta Negra',
    'maldonado/punta-negra',
    'Lotes amplios, muchos de cerca de 1.000 m², al lado de Punta Colorada. El mismo terreno aparece en más de un aviso: compará metros, manzana y precio antes de pensar que son varios.'
  ),
  zone(
    'La Paloma',
    'rocha/la-paloma',
    'Incluye La Aguada, Costa Azul, Arachania y otros balnearios pegados. Hay lotes chicos y fracciones grandes, así que compará por metro cuadrado, y varios vendedores aceptan cuotas.'
  ),
  zone(
    'Sauce de Portezuelo',
    'maldonado/sauce-de-portezuelo',
    'Al lado de Ocean Park y Portezuelo, con lotes de balneario entre árboles. Mirá si el aviso vende la propiedad o sólo la posesión y pedí el título antes de señar.'
  ),
  zone(
    'Villa Serrana',
    'lavalleja/villa-serrana',
    'El agua corriente no llega a todo el pueblo: preguntá si el lote depende de un pozo o de agua de lluvia. Es sierra, así que mirá la pendiente y el acceso, y pedí en la Intendencia las reglas para construir.'
  ),
  zone(
    'Punta del Este',
    'maldonado/punta-del-este',
    'Incluye la península, las paradas de la Mansa y la Brava, Pinares, Golf y San Rafael. La altura permitida cambia de una zona a otra y pesa en el precio. En barrios privados sumá los gastos comunes.'
  ),
  zone(
    'Colonia del Sacramento',
    'colonia/colonia-del-sacramento',
    'El Barrio Histórico y su entorno tienen protección patrimonial: consultá qué autorizaciones pide ese padrón antes de proyectar. En los barrios privados preguntá los gastos comunes.'
  ),
  zone(
    'Balneario Buenos Aires',
    'maldonado/balneario-buenos-aires',
    'Es el balneario donde más se repiten los avisos: un mismo lote sale en varias inmobiliarias, a veces con otro precio. Compará metros, calle y distancia al mar.'
  ),
  zone(
    'Punta Colorada',
    'maldonado/punta-colorada',
    'Lotes de cerca de 1.000 m², entre Piriápolis y Punta Negra. Algunos son de fraccionamientos en preventa: preguntá si ya tienen padrón propio y qué servicios están hechos.'
  ),
  zone(
    'La Esmeralda',
    'rocha/la-esmeralda',
    'Hay avisos que dicen que no llega el agua de OSE y que la luz está sólo en algunas esquinas: preguntá por ese lote, con qué agua contarías y cuánto sale acercar la luz.'
  ),
  zone(
    'El Pinar',
    'canelones/el-pinar',
    'Está entre la playa y el arroyo Pando. Si el lote queda cerca del arroyo, preguntá hasta dónde llegó el agua en las crecidas. Consultá también si el saneamiento pasa por esa cuadra.'
  ),
  zone(
    'Playa Hermosa',
    'maldonado/playa-hermosa',
    'Entre Piriápolis y Playa Verde, con lotes chicos que suben hacia el cerro de los Burros. Los de arriba tienen vista y también pendiente: pedí el desnivel antes de comparar por metro.'
  ),
  zone(
    'Ocean Park',
    'maldonado/ocean-park',
    'Muchos lotes están arbolados: preguntá qué árboles se pueden sacar y cuánto cuesta limpiar y nivelar. Confirmá también que el agua y la luz pasen por esa calle.'
  ),
  zone(
    'Las Piedras',
    'canelones/las-piedras',
    'Conviven lotes para una casa, predios con galpones y fracciones de varias hectáreas sobre la ruta 5: filtrá por superficie para comparar parecidos. Si hay algo construido, preguntá si está regularizado.'
  ),
  place(
    'Costa de Oro',
    { zona: COSTA_DE_ORO.join(',') },
    'De Neptunia a Jaureguiberry: Salinas, Atlántida, Parque del Plata, La Floresta, San Luis, Santa Ana y otros. Son pueblos distintos: elegí uno en los filtros para comparar, y mirá la distancia al mar y si la calle tiene agua y luz.'
  ),
  zone(
    'Solymar',
    'canelones/solymar',
    'Algunos lotes traen una construcción vieja: sumá la demolición. Compará por separado lo que está al norte y al sur de la avenida Giannattasio. Preguntá si el saneamiento pasa por la cuadra.'
  ),
  zone(
    'Punta Ballena',
    'maldonado/punta-ballena',
    'Incluye Solanas, Portezuelo, Chihuahua, Ocean Park, Sauce de Portezuelo y Laguna del Sauce. Son lugares muy distintos: elegí uno en los filtros antes de comparar el metro cuadrado.'
  ),
  zone(
    'Pando',
    'canelones/pando',
    'Hay lotes de ciudad y fracciones cercanas a una hectárea. Una parte ya tiene casa o galpón: preguntá si la obra está regularizada y si el padrón debe contribución.'
  ),
  zone(
    'Barros Blancos',
    'canelones/barros-blancos',
    'Casi todo son predios grandes. Preguntá si el suelo es urbano, suburbano o rural y si se puede dividir: de eso depende para qué te sirve y cuánto vale el metro.'
  ),
  zone(
    'San Carlos',
    'maldonado/san-carlos',
    'Predominan las fracciones grandes y hay pocos lotes de ciudad. Mirá la categoría del suelo y la distancia real al centro: un aviso de San Carlos puede quedar en el campo.'
  ),
  zone(
    'San Luis',
    'canelones/san-luis',
    'Lotes chicos de balneario, en la Costa de Oro. Con pocos metros pesan más los retiros: pedí cuánto podés ocupar del terreno. Mirá también la distancia al mar y el estado de la calle.'
  ),
  zone(
    'José Ignacio',
    'maldonado/jose-ignacio',
    'Incluye La Juanita, Santa Mónica y Edén Rock, donde los precios no se parecen a los del pueblo. El casco tiene reglas propias de altura y de ocupación: pedí la norma de ese padrón a la Intendencia.'
  ),
  zone(
    'La Pedrera',
    'rocha/la-pedrera',
    'Incluye Punta Rubia, San Antonio y Pueblo Nuevo. Va del lote de balneario a la fracción de varios miles de metros: compará por metro cuadrado y preguntá el agua y la luz de esa calle.'
  ),
  {
    path: `${LANDINGS_PATH}/financiados`,
    filters: { tipo: 'terreno', tiene: 'financia' },
    name: 'Terrenos financiados en Uruguay',
    title: 'Terrenos financiados en Uruguay',
    lead: 'Avisos que hablan de cuotas o de financiación. Pedí por escrito la entrega, la cantidad de cuotas, la moneda, el interés y cuándo escriturás: mientras tanto el terreno puede seguir a nombre del vendedor.',
    pitch: PITCH,
    noun: 'terrenos en venta con financiación',
  },
  {
    path: `${LANDINGS_PATH}/financiados-en-maldonado`,
    filters: { departamento: 'Maldonado', tipo: 'terreno', tiene: 'financia' },
    name: 'Terrenos financiados en Maldonado',
    title: 'Terrenos financiados en Maldonado',
    lead: 'Lotes de Maldonado cuyo aviso ofrece cuotas. Sumá la entrega y todas las cuotas y compará ese total con el precio al contado. Si es un barrio privado, preguntá desde cuándo se pagan los gastos comunes.',
    pitch: PITCH,
    noun: 'terrenos con financiación en Maldonado',
  },
  {
    path: `${LANDINGS_PATH}/baratos`,
    filters: { tipo: 'terreno', preciomax: '30000' },
    name: 'Terrenos baratos en venta en Uruguay',
    title: 'Terrenos baratos en venta en Uruguay',
    lead: 'Terrenos que piden hasta US$ 30.000. Muchos son lotes chicos de balneario, sobre todo en Rocha. Antes de señar confirmá que tengan padrón propio, título y calle abierta, y cuánto sale llevar el agua y la luz.',
    pitch: PITCH,
    noun: 'terrenos hasta US$ 30.000 en Uruguay',
  },
  {
    path: `${LANDINGS_PATH}/baratos-en-maldonado`,
    filters: { departamento: 'Maldonado', tipo: 'terreno', preciomax: '50000' },
    name: 'Terrenos baratos en Maldonado',
    title: 'Terrenos baratos en Maldonado',
    lead: 'Terrenos de Maldonado que piden hasta US$ 50.000. Buena parte está en Piriápolis y los balnearios vecinos. A este precio mirá si se vende la propiedad o la posesión, la pendiente y los servicios de la calle.',
    pitch: PITCH,
    noun: 'terrenos hasta US$ 50.000 en Maldonado',
  },
  {
    path: `${LANDINGS_PATH}/baratos-en-montevideo`,
    filters: { departamento: 'Montevideo', tipo: 'terreno', preciomax: '100000' },
    name: 'Terrenos baratos en Montevideo',
    title: 'Terrenos baratos en Montevideo',
    lead: 'Terrenos de Montevideo que piden hasta US$ 100.000, casi todos lejos de la costa. Mirá el frente y los metros, si está ocupado, si comparte padrón y si debe contribución o saneamiento.',
    pitch: PITCH,
    noun: 'terrenos hasta US$ 100.000 en Montevideo',
  },
])
