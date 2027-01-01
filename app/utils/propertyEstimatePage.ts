// Content of `/cuanto-vale-mi-propiedad-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// For the owner: how much to ask for a home, to rent it all year, by season or to sell it. The figures
// come from the estimator (utils/propertyEstimate.ts); here is only what goes around it.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import type { PhotoTile } from './photoTile'

/** Day every figure below was read from its source. */
export const PROPERTY_ESTIMATE_VERIFIED_AT = '2026-12-30'

export const PROPERTY_ESTIMATE_SOURCES: readonly PageSource[] = [
  {
    label: 'Alquileres publicados que comparamos',
    url: 'https://cambio-uruguay.com/alquileres-uruguay',
    publisher: 'Cambio Uruguay',
  },
  {
    label: 'Ventas publicadas que comparamos',
    url: 'https://cambio-uruguay.com/venta-viviendas-uruguay',
    publisher: 'Cambio Uruguay',
  },
]

export const PROPERTY_ESTIMATE_FAQS: readonly FaqItem[] = [
  {
    id: 'tasacion',
    question: '¿Sirve como tasación?',
    answer:
      'No. Es lo que se pide en avisos parecidos. Para un banco, una herencia o un juicio hace falta un tasador, que visita la propiedad.',
  },
  {
    id: 'precio-final',
    question: '¿Es el precio al que se cierra?',
    answer:
      'Es el precio que se pide en los avisos. El que se firma no se publica, y suele ser menor.',
  },
  {
    id: 'sin-numero',
    question: '¿Por qué a veces no hay número?',
    answer:
      'Porque hay pocos avisos parecidos en la zona. Preferimos no contestar antes que inventar una cifra.',
  },
  {
    id: 'semanas',
    question: '¿De dónde salen las semanas?',
    answer:
      'De cuánto tardaron en salir de cada portal los avisos parecidos. Un aviso que sale no siempre se alquiló: a veces vence o el dueño lo baja.',
  },
  {
    id: 'temporada',
    question: '¿Cómo se calcula la temporada?',
    answer:
      'Con lo que piden los dueños en InfoCasas por enero, febrero y Fin de Año, en casas o apartamentos con los mismos dormitorios.',
  },
  {
    id: 'datos',
    question: '¿Guardan los datos de mi propiedad?',
    answer:
      'Los datos quedan en la dirección de la página. Si elegís «Guardar en mi panel», también se guardan en tu cuenta.',
  },
]

export const PROPERTY_ESTIMATE_PAGE: ContentPageMeta = {
  path: '/cuanto-vale-mi-propiedad-uruguay',
  title: '¿Cuánto vale mi casa? Alquiler y venta',
  description:
    'Cuánto pedir por tu casa o apartamento: alquiler de todo el año, temporada o venta, comparado con los avisos publicados hoy en tu zona.',
  h1: '¿Cuánto vale mi casa o mi apartamento?',
  eyebrow: 'ESTIMADOR',
  icon: 'mdi-home-search-outline',
  lead: 'Decinos dónde queda y cómo es: te decimos cuánto se pide hoy por una parecida, para alquilar todo el año, por temporada o vender.',
  verifiedAt: PROPERTY_ESTIMATE_VERIFIED_AT,
  sources: PROPERTY_ESTIMATE_SOURCES,
  faqs: PROPERTY_ESTIMATE_FAQS,
  related: [
    { to: '/panel-inmobiliario', label: 'Seguir tus propiedades y su precio' },
    { to: '/analisis-alquileres-uruguay', label: 'Cuánto se pide de alquiler en cada zona' },
    { to: '/evolucion-precio-viviendas-uruguay', label: 'Si los precios de venta suben o bajan' },
    { to: '/inmobiliarias-uruguay', label: 'Inmobiliarias y sus avisos' },
  ],
}

/** One question of each kind, already asked: what the page answers before the reader types. */
export const PROPERTY_ESTIMATE_EXAMPLES: readonly (PhotoTile & {
  query: Record<string, string>
})[] = [
  {
    key: 'alquiler',
    title: 'Alquilar todo el año',
    note: 'Apartamento de 2 dormitorios en Pocitos',
    photo: '/img/grabados/propiedades/alquiler.webp',
    query: {
      operation: 'rent',
      department: 'Montevideo',
      zone: 'Pocitos',
      type: 'apartamento',
      bedrooms: '2',
      area: '65',
    },
  },
  {
    key: 'temporada',
    title: 'Alquilar en temporada',
    note: 'Casa de 2 dormitorios en Piriápolis',
    photo: '/img/grabados/propiedades/temporada.webp',
    query: {
      operation: 'season',
      department: 'Maldonado',
      zone: 'Piriápolis',
      type: 'casa',
      bedrooms: '2',
    },
  },
  {
    key: 'venta-apartamento',
    title: 'Vender un apartamento',
    note: 'De 2 dormitorios en Punta del Este',
    photo: '/img/grabados/propiedades/apartamento.webp',
    query: {
      operation: 'sale',
      department: 'Maldonado',
      zone: 'Punta del Este',
      type: 'apartamento',
      bedrooms: '2',
      area: '80',
    },
  },
  {
    key: 'venta',
    title: 'Vender una casa',
    note: 'De 3 dormitorios en Solymar',
    photo: '/img/grabados/propiedades/venta.webp',
    query: {
      operation: 'sale',
      department: 'Canelones',
      zone: 'Solymar',
      type: 'casa',
      bedrooms: '3',
      area: '120',
    },
  },
]
