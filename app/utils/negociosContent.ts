// Los textos fijos de /negocios-uruguay: las preguntas, las fuentes y qué sigue.
import type { PageLink } from './contentPage'
import type { FaqItem } from './faqAnswers'
import { type NegocioRubro, negocioPlural } from './negociosRubros'
import type { PageSource } from './pageSeo'

export const DENTAL_PRICES_PATH = '/precios-dentista-uruguay'

const HOW_OFTEN: FaqItem = {
  id: 'actualiza',
  question: '¿Cada cuánto se actualiza?',
  answer:
    '- La lista se vuelve a leer cada cinco semanas y el sitio web de cada negocio, una vez por mes.\n- El que cerró para siempre, o que Google no muestra desde hace 70 días, sale solo.\n- Una promoción se quita cuando vence.\n- El teléfono y las opiniones se le piden a Google en el momento.',
}
const FIX: FaqItem = {
  id: 'corregir',
  question: 'Es mi negocio y hay algo mal. ¿Cómo se corrige?',
  answer:
    'Escribinos con el nombre del negocio y qué hay que cambiar. Lo corregimos o lo sacamos, sin costo.\nEl nombre, la dirección y las opiniones se cambian en tu ficha de Google.',
  link: { label: 'Ir a la página de contacto', to: '/contacto' },
}
const PAID: FaqItem = {
  id: 'pagan',
  question: '¿Los negocios pagan por aparecer?',
  answer:
    'No. Nadie paga por estar ni por salir más arriba. Tampoco visitamos ninguno: aparecer acá no es una recomendación.',
}

export const NEGOCIOS_HUB_FAQ: readonly FaqItem[] = [
  {
    id: 'fuente',
    question: '¿De dónde salen los negocios?',
    answer:
      'De Google Maps. Lo que ofrece cada uno y los precios salen de su propio sitio web, y al lado mostramos la frase que lo dice.',
  },
  HOW_OFTEN,
  PAID,
  FIX,
]

export function negociosFaq(rubro: NegocioRubro): FaqItem[] {
  const many = `${rubro.feminine ? 'las' : 'los'} ${negocioPlural(rubro)}`
  return [
    {
      id: 'servicio',
      question: 'Sé que un negocio ofrece un servicio y el filtro no lo muestra. ¿Por qué?',
      answer:
        'Porque el filtro cuenta sólo lo que está escrito en su nombre o en su sitio web, y muchos no lo dicen.\nSi te interesa uno que no aparece, llamá y preguntá.',
    },
    ...(rubro.prices
      ? [
          {
            id: 'precio',
            question: '¿El precio que figura es el que me van a cobrar?',
            answer:
              'No siempre. Es el que estaba en su sitio el día que lo leímos: la página de cada uno muestra la frase y la fecha.\nPuede haber cambiado o no incluir todo. Confirmalo antes de ir.',
          },
        ]
      : []),
    {
      id: 'orden',
      question: `¿En qué orden salen ${many}?`,
      answer: [
        'Por calidad y precio. El orden se puede cambiar.',
        '- Primero, el puntaje de Google Maps, que pesa más cuantas más opiniones tiene: una sola de 5 no le gana a cien de 4,8.',
        '- Suben un poco los que tienen opiniones que hablan bien del precio, y bajan los que juntan dos quejas o más de lo que cobran.',
        ...(rubro.key === 'dentistas'
          ? [
              '- Suben los que publican precios más bajos que la mayoría y bajan los que cobran más.',
            ]
          : []),
      ].join('\n'),
    },
    HOW_OFTEN,
    PAID,
    FIX,
  ]
}

export const NEGOCIOS_SOURCES: readonly PageSource[] = [
  { label: 'Google Maps', url: 'https://www.google.com/maps', publisher: 'Google' },
  {
    label: 'Mapa de barrios de Montevideo',
    url: 'https://www.gub.uy/instituto-nacional-estadistica/datos-y-estadisticas/estadisticas/mapas-vectoriales-ano-2011',
    publisher: 'INE',
  },
  {
    label: 'Límites de los departamentos',
    url: 'https://www.openstreetmap.org/copyright',
    publisher: '© colaboradores de OpenStreetMap',
  },
]

export const NEGOCIOS_NEXT: readonly PageLink[] = [
  { to: '/donde-abrir-un-negocio-uruguay', label: 'Dónde falta cada rubro' },
  { to: '/donde-abrir-un-restaurante-uruguay', label: 'Locales para poner comida' },
  { to: DENTAL_PRICES_PATH, label: 'Cuánto cobra un dentista' },
  {
    to: '/residenciales-para-adultos-mayores-uruguay',
    label: 'Residenciales para adultos mayores',
  },
  { to: '/services-oficiales-de-autos-uruguay', label: 'Services oficiales de autos' },
  { to: '/armadores-de-muebles-montevideo', label: 'Armadores de muebles' },
  { to: '/directorios-uruguay', label: 'Todos los directorios' },
]
