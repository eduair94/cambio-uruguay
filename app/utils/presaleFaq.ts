// What /apartamentos-en-pozo-uruguay explains under its list. The limits are the ones of PRESALE_POLICY and
// DEAL_POLICY (classes/propertyyield): tests/unit/presale.test.ts keeps them the same.
import type { PageLink } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import { PROPERTY_SALES_PATH, RENT_DEALS_PATH } from './propertySales'

export const PRESALE_VERIFIED = '2026-12-31'

export const PRESALE_STEPS: readonly string[] = [
  '**Leemos la entrega y los gastos de ocupación en el aviso.** Si no dice los gastos, sumamos 4 %, lo habitual entre los que sí los dicen.',
  '**Buscamos terminados parecidos** en el barrio y las cuadras cercanas, y los corregimos por superficie, dormitorios, baños, cochera y si están a estrenar.',
  '**Comparamos el precio con gastos** contra lo que piden hoy esos terminados.',
  '**Ordenamos por esa diferencia.** Los que piden 25 % menos o todavía menos van al final: casi siempre hay un error o un motivo que averiguar.',
  '**Estimamos el alquiler** que pediría hoy si ya estuviera terminado, y restamos un mes vacío por año, arreglos, IRPF y gastos de compra.',
  '**Contamos la espera:** repartimos esa renta en los diez años que empiezan hoy, con los meses de obra sin cobrar nada.',
]

export const PRESALE_LEFT_OUT: readonly string[] = [
  'Los que no dicen la fecha de entrega o la superficie.',
  'Los que tienen menos de 10 parecidos, o parecidos que piden precios muy distintos entre sí.',
  'Los que quedan a más de 45 % de un terminado: casi siempre hay un error en el aviso.',
  'Los que publican un precio «desde», una cuota o un anticipo en lugar del precio de la unidad.',
]

export const PRESALE_CHECKS: readonly string[] = [
  '**Inscribí la promesa de compraventa.** Inscripta en el Registro, tenés un derecho real frente a cualquier venta o gravamen posterior. Sin inscribir, sólo podés reclamarle a quien te vendió.',
  '**Preguntá si hay una hipoteca sobre la obra** y qué pasa con tu unidad si el banco la ejecuta.',
  '**Pedí por escrito la fecha de entrega,** cuánto puede atrasarse y qué te pagan si se atrasa.',
  '**Averiguá cómo se ajusta lo que falta pagar:** en dólares fijos, por el costo de la construcción o por otro índice.',
  '**Pedí los metros propios por separado.** Muchos avisos suman terraza y espacios comunes.',
  '**Preguntá qué entra en los gastos de ocupación** y qué se paga aparte: cochera, honorarios y escritura.',
  '**Mirá otra obra terminada de la misma empresa** y preguntá a quienes viven ahí si se entregó en fecha.',
]

export const PRESALE_FAQ: FaqItem[] = [
  {
    id: 'conviene',
    question: '¿Conviene comprar en pozo?',
    answer:
      'Depende del precio, no de que esté en pozo. Si pide lo mismo que uno terminado, pagás igual y además esperás y corrés el riesgo de la obra. A favor queda la forma de pago, si te deja pagar en cuotas durante la construcción.',
  },
  {
    id: 'sube',
    question: '¿Va a valer más cuando lo terminen?',
    answer:
      'Nadie lo sabe hoy, y por eso no lo sumamos. Lo que sí se puede mirar es cuánto piden ahora los terminados parecidos: es lo que muestra cada aviso de la lista.',
  },
  {
    id: 'gastos',
    question: '¿Qué son los gastos de ocupación?',
    answer:
      'Lo que se paga al recibir la unidad por conexiones, reglamento de copropiedad y planos. La mayoría de los avisos pide entre 3 % y 5 % del precio. Esta página ya los suma.',
  },
  {
    id: 'promovida',
    question: '¿Qué cambia si es vivienda promovida?',
    answer:
      'La Ley 18.795 permite exonerar de ITP la primera venta y de impuesto a la renta el alquiler, si el proyecto fue declarado promovido. Pedí esa resolución: que el aviso lo diga no alcanza. La cuenta de cada unidad no descuenta el beneficio.',
    link: {
      label: 'Qué exonera la vivienda promovida',
      to: '/por-que-no-baja-el-alquiler-uruguay',
    },
  },
  {
    id: 'error',
    question: '¿Cuánto le puede errar la comparación?',
    answer:
      'Bastante en una unidad suelta. Compara precios pedidos, no de escritura, y no ve la vista, el piso ni las terminaciones. Una diferencia de menos de 15 % tomala como un precio parecido.',
  },
]

export const PRESALE_NEXT: PageLink[] = [
  {
    to: RENT_DEALS_PATH,
    label: 'Terminadas para comprar y alquilar',
    note: 'Las que dejan más que lo usual en su zona, sin espera',
  },
  {
    to: PROPERTY_SALES_PATH,
    label: 'Todas las viviendas en venta',
    note: 'Con filtros, mapa y rentabilidad estimada',
  },
  {
    to: '/cuanto-vale-mi-propiedad-uruguay',
    label: '¿Cuánto vale una propiedad?',
    note: 'Estimá cualquier unidad con sus datos',
  },
  {
    to: '/impuesto-a-las-trasmisiones-patrimoniales-uruguay',
    label: 'ITP: cuánto se paga al comprar',
    note: 'El impuesto que la vivienda promovida puede evitar',
  },
]

export const PRESALE_SOURCES: readonly PageSource[] = [
  {
    label: 'Ley 8.733, artículos 15 y 18: promesa de compraventa inscripta',
    url: 'https://www.impo.com.uy/bases/leyes/8733-1931',
    publisher: 'IMPO',
  },
  {
    label: 'Ley 18.795, artículo 4: beneficios de la vivienda promovida',
    url: 'https://www.impo.com.uy/bases/leyes/18795-2011',
    publisher: 'IMPO',
  },
  {
    label: 'Ley de viviendas promovidas',
    url: 'https://www.anv.gub.uy/ley-de-viviendas-promovidas',
    publisher: 'ANV',
  },
]
