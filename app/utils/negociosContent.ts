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
    'Cada lista se vuelve a leer de Google Maps una vez por mes, y el sitio web de cada negocio también. El que figura cerrado para siempre sale solo, igual que el que Google no muestra desde hace 45 días. Una promoción se quita cuando vence, y el teléfono y las opiniones se le piden a Google en el momento.',
}
const FIX: FaqItem = {
  id: 'corregir',
  question: 'Es mi negocio y hay algo mal. ¿Cómo se corrige?',
  answer:
    'Escribinos desde la página de contacto con el nombre del negocio y qué hay que cambiar. Lo corregimos o lo sacamos, sin costo. El nombre, la dirección y las opiniones vienen de Google Maps: esos datos se cambian en tu ficha de Google.',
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
        'Porque el filtro cuenta sólo lo que está escrito en su nombre o en su sitio web. Muchos no tienen sitio, o no lo dicen. Si te interesa uno que no aparece, llamá y preguntá.',
    },
    ...(rubro.prices
      ? [
          {
            id: 'precio',
            question: '¿El precio que figura es el que me van a cobrar?',
            answer:
              'No siempre. Es el que estaba escrito en el sitio del negocio el día que lo leímos, y la página de cada uno muestra la frase y la fecha. Puede haber cambiado o no incluir todo: confirmalo antes de ir.',
          },
        ]
      : []),
    {
      id: 'orden',
      question: `¿En qué orden salen ${many}?`,
      answer: [
        'Por calidad y precio. La calidad es el puntaje de Google Maps, que pesa más cuantas más opiniones tiene: un negocio con una sola opinión de 5 no queda antes que uno con cien opiniones y 4,8. Después suben un poco los que tienen opiniones que hablan bien del precio.',
        ...(rubro.key === 'dentistas'
          ? [
              'También suben los que publican precios más bajos que la mayoría y bajan los que cobran más.',
            ]
          : []),
        'El orden se puede cambiar.',
      ].join(' '),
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
  { to: DENTAL_PRICES_PATH, label: 'Cuánto cobra un dentista' },
  {
    to: '/residenciales-para-adultos-mayores-uruguay',
    label: 'Residenciales para adultos mayores',
  },
  { to: '/armadores-de-muebles-montevideo', label: 'Armadores de muebles' },
  { to: '/directorios-uruguay', label: 'Todos los directorios' },
]
