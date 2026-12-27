// The fixed texts under /terrenos-en-venta-uruguay and /oportunidades-terrenos-uruguay: the questions,
// the three reasons of an opportunity, what is discarded, the official price of the hectare and the
// sources. Every law and official figure was read at its source on LAND_VERIFIED. The limits are the ones
// of LAND_POLICY and COMPARE_POLICY (classes/terrenos): tests/unit/landFaq.test.ts keeps them the same.
import { CADASTRAL_SEDE_URL } from './cadastralValue'
import type { PageLink } from './contentPage'
import type { FaqItem } from './faqAnswers'
import { LAND_DEALS_PATH, LAND_PATH, type LandReason } from './land'
import type { PageSource } from './pageSeo'

export const LAND_VERIFIED = '2026-12-26'

/** Ley 10.723, art. 16: the smallest lot. Ley 18.308, arts. 31 and 35: rural land and who authorises. */
export const LAND_LAW_LOT = 'https://www.impo.com.uy/bases/leyes/10723-1946/16'
export const LAND_LAW_RURAL = 'https://www.impo.com.uy/bases/leyes/18308-2008/31'
export const LAND_LAW_PERMIT = 'https://www.impo.com.uy/bases/leyes/18308-2008/35'
export const LAND_FLOOD_MAP =
  'https://www.gub.uy/ministerio-ambiente/politicas-y-gestion/mapa-riesgo'
export const LAND_GUIDE = '/guias/comprar-un-terreno-uruguay'

export const LAND_FAQ: FaqItem[] = [
  {
    id: 'origen',
    question: '¿De dónde salen estos avisos?',
    answer:
      'De InfoCasas y Casasweb. Los leemos varias veces por día y cada terreno lleva al aviso original, que es donde se contacta a quien vende. No vendemos terrenos ni cobramos por aparecer.',
  },
  {
    id: 'faltan',
    question: '¿Por qué no están los de Mercado Libre y El Gallito?',
    answer:
      'Mercado Libre pide en su robots.txt que los programas no recorran sus páginas de resultados, y los términos de El Gallito prohíben la lectura automática. Buscá también ahí: puede haber terrenos que no vas a ver acá.',
  },
  {
    id: 'tipos',
    question: '¿Qué diferencia hay entre un terreno, una chacra y un campo?',
    answer:
      'Acá un terreno es un lote, casi siempre para una casa. Una chacra es suelo rural de menos de 100 hectáreas. Un campo tiene 100 hectáreas o más, o 10 o más si el título del aviso lo llama campo. Es nuestra manera de ordenar los avisos, no una categoría legal.',
  },
  {
    id: 'precio',
    question: '¿Cuánto cuesta el metro cuadrado de terreno en Uruguay?',
    answer:
      'No hay una cifra que sirva para todo el país. A fines de diciembre de 2026 el precio típico iba de unos US$ 30 por m² en el lugar más barato a unos US$ 3.000 en el más caro, entre cerca de cien lugares con avisos suficientes. La tabla de esta página dice lo que se pide hoy en cada uno.',
    link: { label: 'Ver los precios por zona', to: `${LAND_PATH}#precios-por-zona` },
  },
  {
    id: 'construir',
    question: '¿Puedo construir en cualquiera de estos terrenos?',
    answer:
      'No, y el aviso no alcanza para saberlo. Qué se puede construir, cuánto y con qué retiros lo define la intendencia para cada padrón, y hace falta su permiso. Preguntá con el número de padrón antes de pagar una seña.',
    link: { label: 'Qué mirar antes de comprar un terreno', to: LAND_GUIDE },
  },
  {
    id: 'minimo',
    question: '¿Cuál es el tamaño mínimo de un lote?',
    answer:
      'Para crear un lote nuevo la Ley 10.723 pide 300 m² en suelo urbano o suburbano. En suelo rural pide 5 hectáreas, o 3 en Montevideo, Canelones, San José, Maldonado y Colonia. Hay excepciones, y cada departamento puede pedir más.',
  },
  {
    id: 'inundacion',
    question: '¿Cómo sé si un terreno se inunda?',
    answer:
      'Cuando el aviso publica su ubicación miramos el mapa oficial de riesgo de inundación y lo avisamos en la ficha. El mapa no cubre todo el país: «Sin dato» no quiere decir que no se inunde. Preguntá en la intendencia y a los vecinos.',
  },
]

export const LAND_DEALS_FAQ: FaqItem[] = [
  {
    id: 'compra',
    question: '¿Una oportunidad es una buena compra?',
    answer:
      'No necesariamente. Quiere decir que el aviso pide menos que otros parecidos y que no encontramos en el texto ni en los mapas un motivo que lo explique. El motivo puede existir igual: una deuda, un título con problemas, un pozo, una calle que no está abierta.',
    link: { label: 'Qué mirar antes de comprar un terreno', to: LAND_GUIDE },
  },
  {
    id: 'firme',
    question: '¿Qué quiere decir «Comparación firme» y «Para mirar»?',
    answer:
      'Es firme cuando el motivo es el precio de un terreno, los parecidos piden precios muy cercanos entre sí y el texto del aviso confirma la superficie. Todo lo demás es para mirar, y ahí entran siempre las chacras.',
  },
  {
    id: 'faltan',
    question: '¿Por qué vi un terreno más barato que no está en la lista?',
    answer:
      'Puede tener algo construido, vender la posesión, estar en suelo rural o en una zona inundable, no aclarar la superficie o no tener parecidos con qué compararlo. También dejamos afuera lo que pide más de 55 % menos que el resto: casi siempre se vende otra cosa.',
  },
  {
    id: 'campos',
    question: '¿Por qué no hay campos entre las oportunidades?',
    answer:
      'Porque el precio de un campo depende sobre todo del suelo, y los avisos no lo dicen de una forma que se pueda comparar. Un campo barato por hectárea puede ser simplemente un campo con peor suelo.',
  },
  {
    id: 'cambia',
    question: '¿Cada cuánto cambia la lista?',
    answer:
      'Volvemos a comparar todos los avisos cinco veces por día. Un terreno sale de la lista cuando el portal deja de publicarlo, cuando sube su precio o cuando aparecen parecidos más baratos.',
  },
]

/** When each reason counts and what it does not say. Their names and icons: LAND_REASON_TEXT. */
export const LAND_REASON_RULES: ReadonlyArray<{
  reason: LandReason
  rule: string
  limit: string
}> = [
  {
    reason: 'price',
    rule: 'Un terreno pide por m² al menos 20 % menos que los parecidos; una chacra, al menos 30 % menos. Además pide menos que tres de cada cuatro de ellos.',
    limit:
      'Si los parecidos piden precios muy distintos entre sí no hay comparación, y no aparece. Ninguno de esos precios es el que se terminó pagando.',
  },
  {
    reason: 'rent',
    rule: 'Es un lote vacío de 200 a 3.000 m² que pide al menos 10 % menos que los parecidos. Entre su precio y el de una casa terminada del barrio, de 2 o 3 dormitorios, quedan US$ 1.500 o más por cada m² de la casa.',
    limit:
      'Los US$ 1.500 son un límite nuestro: no encontramos un costo oficial de construcción por m² en Uruguay. Pedí el presupuesto de la obra antes de hacer la cuenta. El alquiler anual y el de enero van por separado y no se suman.',
  },
  {
    reason: 'growth',
    rule: 'La localidad sumó al menos 25 % de viviendas entre los censos de 2011 y 2023, o al menos 25 % de sus m² de vivienda son de 2015 en adelante. En todo el país las viviendas crecieron 19 %.',
    limit:
      'Nunca alcanza por sí solo: acompaña a uno de los otros dos. En Montevideo no hay dato, porque el censo la cuenta como una sola localidad.',
  },
]

/** Cheap for a reason: out of the list whatever they ask. */
export const LAND_DISCARDED: readonly string[] = [
  'Los que venden la posesión o derechos, y no el terreno con su título.',
  'Los que están en preventa o publican un precio «desde».',
  'Los que ya tienen algo construido: ese precio incluye otra cosa.',
  'Los que no aclaran la superficie, o dan una en el formulario y otra en el texto.',
  'Los que nombran un lugar en el título y están publicados en otro.',
  'Los que el mapa oficial marca con riesgo alto o medio de inundación, o al alcance del mar.',
  'Los que se venden como lote y están en suelo rural, que la ley no deja dividir para hacer casas.',
  'Los que piden más de 55 % menos que los parecidos.',
]

export const LAND_NEXT: PageLink[] = [
  {
    to: LAND_DEALS_PATH,
    label: 'Oportunidades en terrenos',
    note: 'Los que piden menos que otros parecidos de su zona, y por qué',
  },
  {
    to: LAND_GUIDE,
    label: 'Comprar un terreno: qué mirar',
    note: 'Suelo, servicios, inundación, título, impuestos y permiso',
  },
  {
    to: '/valor-catastral-uruguay',
    label: 'Valor catastral',
    note: 'Qué es, para qué se usa y cómo se consulta con el padrón',
  },
  {
    to: '/venta-viviendas-uruguay',
    label: 'Casas y apartamentos en venta',
    note: 'Para comparar construir con comprar hecho',
  },
]

export const LAND_DEALS_NEXT: PageLink[] = [
  {
    to: LAND_PATH,
    label: 'Todos los terrenos en venta',
    note: 'Con filtros por zona, precio, superficie y servicios',
  },
  {
    to: LAND_GUIDE,
    label: 'Comprar un terreno: qué mirar',
    note: 'Suelo, servicios, inundación, título, impuestos y permiso',
  },
  {
    to: '/guias/derechos-posesorios-uruguay',
    label: 'Derechos posesorios',
    note: 'Por qué un terreno sin título se vende más barato',
  },
  {
    to: '/venta-viviendas-uruguay',
    label: 'Casas y apartamentos en venta',
    note: 'Para comparar construir con comprar hecho',
  },
]

const DIEA_PDF =
  'https://www.gub.uy/ministerio-ganaderia-agricultura-pesca/sites/ministerio-ganaderia-agricultura-pesca/files/documentos/noticias/DIEA-COMPRAVENTAS-A%C3%91O-2025.pdf'

/** DIEA (MGAP), «Precio de la tierra – Compraventas Año 2025»: sales of 10 ha or more, current US$. */
export const LAND_FIELD_SALES = {
  year: 2025,
  url: DIEA_PDF,
  operations: 1_718,
  usdHa: 4_178,
  departments: [
    { department: 'Artigas', usdHa: 2_300, operations: 53 },
    { department: 'Canelones', usdHa: 6_492, operations: 175 },
    { department: 'Cerro Largo', usdHa: 3_194, operations: 111 },
    { department: 'Colonia', usdHa: 9_707, operations: 134 },
    { department: 'Durazno', usdHa: 4_032, operations: 98 },
    { department: 'Flores', usdHa: 4_667, operations: 32 },
    { department: 'Florida', usdHa: 5_265, operations: 116 },
    { department: 'Lavalleja', usdHa: 3_736, operations: 160 },
    { department: 'Maldonado', usdHa: 5_647, operations: 108 },
    { department: 'Paysandú', usdHa: 3_047, operations: 75 },
    { department: 'Río Negro', usdHa: 5_138, operations: 44 },
    { department: 'Rivera', usdHa: 3_074, operations: 67 },
    { department: 'Rocha', usdHa: 3_839, operations: 145 },
    { department: 'Salto', usdHa: 2_886, operations: 53 },
    { department: 'San José', usdHa: 6_842, operations: 122 },
    { department: 'Soriano', usdHa: 7_964, operations: 66 },
    { department: 'Tacuarembó', usdHa: 2_720, operations: 77 },
    { department: 'Treinta y Tres', usdHa: 3_384, operations: 82 },
  ],
}

const CENSUS: PageSource = {
  label: 'Viviendas por localidad, censos de 2011 y 2023',
  url: 'https://sit.mvot.gub.uy/arcgis/rest/services/07_EXTERNO/INDICADORES_CENSO/MapServer',
  publisher: 'INE, publicado por el Ministerio de Vivienda',
}
const CADASTRE: PageSource = {
  label: 'Padrones urbanos y rurales, datos abiertos',
  url: 'https://catalogodatos.gub.uy/dataset/direccion-nacional-de-catastro-padrones-urbanos-y-rurales',
  publisher: 'Dirección Nacional de Catastro',
}
const SHARED_SOURCES: readonly PageSource[] = [
  {
    label: 'Terrenos en venta',
    url: 'https://www.infocasas.com.uy/venta/terrenos',
    publisher: 'InfoCasas',
  },
  {
    label: 'Terrenos en venta',
    url: 'https://www.casasweb.com/venta/terrenos',
    publisher: 'Casasweb',
  },
  {
    label: 'Categorías de suelo',
    url: 'https://sit.mvot.gub.uy/arcgis/rest/services/01_INOT/ORDENAMIENTO_TERRITORIAL/MapServer',
    publisher: 'DINOT, Ministerio de Vivienda',
  },
  {
    label: 'Mapa de riesgo de inundación',
    url: LAND_FLOOD_MAP,
    publisher: 'DINAGUA, Ministerio de Ambiente',
  },
  CENSUS,
  CADASTRE,
]
export const LAND_ABOUT_SOURCES: readonly PageSource[] = [
  ...SHARED_SOURCES,
  {
    label: 'Cédula catastral por padrón',
    url: CADASTRAL_SEDE_URL,
    publisher: 'Dirección Nacional de Catastro',
  },
  {
    label: 'Ley 10.723, artículo 16: tamaño mínimo de los lotes',
    url: LAND_LAW_LOT,
    publisher: 'IMPO',
  },
  {
    label: 'Ley 18.308, artículo 35: permiso para dividir y construir',
    url: LAND_LAW_PERMIT,
    publisher: 'IMPO',
  },
]
export const LAND_DEALS_SOURCES: readonly PageSource[] = [
  ...SHARED_SOURCES,
  { label: 'Ley 18.308, artículo 31: suelo rural', url: LAND_LAW_RURAL, publisher: 'IMPO' },
  {
    label: 'Precio de la tierra, compraventas de 2025',
    url: DIEA_PDF,
    publisher: 'DIEA, Ministerio de Ganadería',
  },
]
