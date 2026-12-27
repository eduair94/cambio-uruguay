// What /oportunidades-compra-para-alquilar-uruguay explains under its list. The limits are the ones of
// DEAL_POLICY and YIELD_POLICY (classes/propertyyield): tests/unit/rentDeals.test.ts keeps them the same.
import type { PageLink } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import { RENTABILITY_SOURCES } from './propertyRentability'
import { PROPERTY_SALES_PATH } from './propertySales'

export const RENT_DEALS_VERIFIED = '2026-12-27'

/** How a home gets into the list, in the order the job decides it. */
export const RENT_DEALS_STEPS: readonly string[] = [
  '**Estimamos cuánto pide alquilada.** Tomamos los alquileres más parecidos del barrio y de las cuadras cercanas, y los corregimos por lo que cambia: superficie, dormitorios, baños, cochera y muebles.',
  '**Contamos el alquiler más bajo del rango**, no el del medio. Si el aviso dice cuánto paga hoy el inquilino, contamos eso.',
  '**Restamos lo que paga un propietario:** un mes vacía por año (dos en zonas de temporada), 0,5 % del precio en arreglos, 10,5 % de IRPF y 8 % de gastos de compra.',
  '**Comparamos con lo usual en la zona.** Entra si deja más que la mitad de las viviendas del mismo tipo que se venden en su barrio, o en su departamento si en el barrio hay pocas.',
]

/** Left out whatever they seem to leave. */
export const RENT_DEALS_DISCARDED: readonly string[] = [
  'Las que hay que reformar o terminar antes de alquilarlas, y las que están en pozo.',
  'Las que están ocupadas y no dicen cuánto paga quien vive ahí.',
  'Las que ofrecen parte del precio: un saldo del BHU o de la ANV, cuotas, derechos.',
  'Las que piden más de 45 % menos que las parecidas: casi siempre hay un error o se vende otra cosa.',
  'Las que tienen menos de 10 alquileres parecidos, o parecidos que piden precios muy distintos entre sí.',
  'Las que nombran un barrio en el título y están publicadas en otro.',
  'Los avisos que no volvimos a ver en 10 días.',
]

export const RENT_DEALS_FAQ: FaqItem[] = [
  {
    id: 'compra',
    question: '¿Una oportunidad es una buena compra?',
    answer:
      'No necesariamente. Quiere decir que, con los precios que se piden hoy, alquilada dejaría más que lo usual en su zona. No vimos la vivienda, el título ni las deudas. Cada aviso dice qué conviene averiguar antes.',
  },
  {
    id: 'neto',
    question: '¿Qué falta restar del porcentaje?',
    answer:
      'La contribución inmobiliaria y el impuesto de Primaria, porque dependen del valor catastral y los avisos no lo dicen. Tampoco están la comisión de una administradora, un inquilino que no paga ni el préstamo, si pedís uno. En la ficha de cada vivienda podés cargar esos números y ver cuánto queda.',
    link: {
      label: 'Cuánto se paga de contribución en cada departamento',
      to: '/contribucion-inmobiliaria-uruguay',
    },
  },
  {
    id: 'firmado',
    question: '¿El alquiler que estiman es el que se firma?',
    answer:
      'No. Sale de lo que piden los avisos, y lo que se firma suele ser menos. Por eso la lista cuenta el más bajo del rango y no el del medio.',
  },
  {
    id: 'temporada',
    question: '¿Y si la alquilo en verano?',
    answer:
      'Es otra cuenta. Una vivienda que se alquila todo el año no está libre en enero, así que no sumamos las dos. En el directorio podés ordenar por lo que deja un enero.',
    link: {
      label: 'Viviendas en venta por lo que deja un enero',
      to: `${PROPERTY_SALES_PATH}?rent=season&sort=season_desc`,
    },
  },
  {
    id: 'cambia',
    question: '¿Cada cuánto cambia la lista?',
    answer:
      'Leemos los avisos de venta una vez por día y rehacemos la cuenta cada hora. Una vivienda sale cuando deja de publicarse, cuando sube su precio o cuando bajan los alquileres parecidos.',
  },
]

export const RENT_DEALS_NEXT: PageLink[] = [
  {
    to: PROPERTY_SALES_PATH,
    label: 'Todas las viviendas en venta',
    note: 'Con la rentabilidad estimada, filtros y mapa',
  },
  {
    to: '/comprar-o-alquilar-uruguay',
    label: '¿Comprar o alquilar?',
    note: 'La cuenta para quien busca dónde vivir',
  },
  {
    to: '/oportunidades-inmobiliarias-uruguay?operation=sale',
    label: 'Viviendas que piden menos que las parecidas',
    note: 'Por precio, sin mirar el alquiler',
  },
  {
    to: '/alquileres-uruguay',
    label: 'Alquileres publicados hoy',
    note: 'Contra qué competiría tu aviso',
  },
]

export const RENT_DEALS_SOURCES: readonly PageSource[] = [
  { ...RENTABILITY_SOURCES.irpf, publisher: 'DGI' },
  { ...RENTABILITY_SOURCES.deductions, publisher: 'IMPO' },
]
