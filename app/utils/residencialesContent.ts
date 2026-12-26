// Los textos fijos de /residenciales-para-adultos-mayores-uruguay: qué exige el Decreto 356/016, qué
// tiene que decir el contrato, a quién se denuncia y las fuentes. Todo se leyó el día de
// RESIDENCIALES_VERIFIED; cómo se eligió cada fuente, en docs/app/RESIDENCIALES.md.
import type { PageLink } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

export const RESIDENCIALES_VERIFIED = '2026-12-26'
export const RESIDENCIALES_DECRETO = 'https://www.impo.com.uy/bases/decretos/356-2016'
export const RESIDENCIALES_CUPO_CAMA = 'https://www.bps.gub.uy/10668/cupo-cama.html'
export const RESIDENCIALES_PRECIOS =
  'https://www.redresidenciales.uy/1045/cual-es-el-precio-mensual-de-residenciales-en-montevideo/'
export const RESIDENCIALES_AVISOS =
  'https://listado.mercadolibre.com.uy/residencial-de-adultos-mayores'

/**
 * Lo que piden por mes los avisos de Mercado Libre y Facebook Marketplace que ofrecen un lugar y ponen un
 * precio creíble, leídos a mano: el más bajo, entre cuáles queda la mitad del medio y el más alto.
 */
export const RESIDENCIALES_PRICE_ADS = {
  day: '2026-12-26',
  count: 21,
  min: 19_000,
  low: 28_000,
  high: 38_000,
  max: 65_000,
}
/** Lo más común en Montevideo según la Red de Residenciales, y desde dónde arranca una compartida. */
export const RESIDENCIALES_PRICE_GUIDE = { from: 60_000, low: 65_000, high: 150_000, doubt: 50_000 }

/** Las tres etapas del trámite (art. 7). */
export const RESIDENCIALES_STAGES = [
  {
    title: 'Registro en el Ministerio de Salud Pública',
    text: 'El residencial entregó toda la documentación del trámite. Quiere decir que lo empezó, no que lo aprobaron.',
  },
  {
    title: 'Certificado social del MIDES',
    text: 'El Ministerio de Desarrollo Social controla que se respeten los derechos de los residentes y cuántas personas los cuidan. Dura cinco años y sin él no hay habilitación.',
  },
  {
    title: 'Habilitación final del Ministerio de Salud Pública',
    text: 'Suma la certificación de Bomberos y la firma de un arquitecto de que el edificio cumple. También dura cinco años y caduca si nadie pide la renovación.',
  },
]

/** Lo que se puede comprobar en una visita, con lo que exige el decreto. */
export const RESIDENCIALES_CHECKS = [
  {
    what: 'Cuidadores de día',
    rule: 'Uno cada 10 residentes que se valen solos y uno cada 5 con dependencia. No pueden estar cocinando ni limpiando: el puesto es sólo para cuidar.',
    article: 'art. 19',
  },
  {
    what: 'Cuidadores de noche',
    rule: 'Uno cada 20 residentes que se valen solos y uno cada 10 con dependencia.',
    article: 'art. 19',
  },
  {
    what: 'Director técnico',
    rule: 'Un médico geriatra o, si no se consigue, un médico general. Evalúa a cada persona en las 48 horas desde que entra.',
    article: 'arts. 24 y 25',
  },
  {
    what: 'Dormitorios',
    rule: 'Cinco metros cuadrados por persona, una cama para cada una (nada de cuchetas), ropero propio y timbre para pedir ayuda.',
    article: 'art. 18',
  },
  {
    what: 'Baños',
    rule: 'Uno cada 10 residentes que se valen solos y uno cada 5 con incontinencia, con agarraderas y timbre.',
    article: 'art. 18',
  },
  {
    what: 'Comida',
    rule: 'Al menos cuatro comidas principales, no más de 12 horas entre la cena y el desayuno, y el menú de la semana a la vista en el comedor.',
    article: 'art. 38',
  },
  {
    what: 'Emergencia móvil',
    rule: 'Si hay residentes con alta dependencia, tiene que tener cobertura de una emergencia privada, donde ese servicio exista.',
    article: 'art. 38',
  },
  {
    what: 'Visitas y salidas',
    rule: 'Las visitas son libres, salvo que perturben o que el residente no las quiera. Las salidas sólo las puede limitar el director técnico por razones médicas; no alcanza con que lo pida la familia.',
    article: 'arts. 25 y 47',
  },
  {
    what: 'Sujeciones y medicación para calmar',
    rule: 'Sólo con indicación médica, con el motivo y la duración escritos en la historia clínica.',
    article: 'arts. 25, 38 y 47',
  },
]

/** Lo que el contrato tiene que tener por escrito (art. 41). */
export const RESIDENCIALES_CONTRACT = [
  'Qué servicios incluye. Lo que el decreto exige se debe igual, aunque el contrato no lo diga.',
  'Si la habitación es individual o compartida. Para cambiarla hace falta el consentimiento del residente.',
  'Cuánto se paga, cómo y con qué ajuste.',
  'Quién paga o garantiza el pago.',
  'Cuándo se puede terminar. Durante la adaptación, que dura al menos 30 días, alcanza con que el residente no quiera seguir.',
  'El plazo mínimo de permanencia si una de las partes lo termina, que no puede ser de menos de 20 días.',
  'Cuánto tiempo guardan la cama y cuánto se paga si lo internan o se va por un tiempo.',
]

export const RESIDENCIALES_FAQ: FaqItem[] = [
  {
    id: 'habilitado',
    question: '¿Cómo sé si un residencial está habilitado?',
    answer:
      'Buscalo en esta página por nombre, calle o teléfono: «Habilitado por el MSP» quiere decir que está en la última lista publicada. Después pedile al residencial la constancia de habilitación y mirá la fecha, porque dura cinco años.',
  },
  {
    id: 'no-aparece',
    question: '¿Y si el residencial que busco no aparece?',
    answer:
      'Probá con la calle o el teléfono: las listas a veces usan otro nombre. Si tampoco, puede haber abierto hace poco, haberse mudado o no haber empezado el trámite. Preguntale al residencial y confirmalo con el Ministerio de Salud Pública: funcionar sin registro ni habilitación es una infracción grave.',
  },
  {
    id: 'diferencia',
    question: '¿Qué diferencia hay entre un residencial, un hogar de ancianos y una casa de salud?',
    answer:
      'El decreto llama «hogar» al que no tiene fines de lucro y es de una asociación civil o una fundación. Los demás tienen fines de lucro y suelen llamarse residencial, casa de salud o geriátrico. A todos se les pide la misma habilitación. En las listas oficiales aparecen como ELEPEM, establecimiento de larga estadía para personas mayores.',
  },
  {
    id: 'bps',
    question: '¿El BPS paga un residencial?',
    answer:
      'En algunos casos. El cupo cama ayuda a pagar un residencial a jubilados y pensionistas por sobrevivencia de ingresos bajos, sin vivienda propia, que según una evaluación del BPS ya no pueden vivir solos. Se pide en el BPS, por el *1997 o el 0800 1997.',
    link: {
      label: 'Qué viviendas y ayudas da el BPS.',
      to: '/guias/viviendas-para-jubilados-bps-uruguay',
    },
  },
  {
    id: 'edad',
    question: '¿Desde qué edad se puede entrar?',
    answer:
      'Desde los 65 años. Alguien menor puede entrar con autorización expresa del Ministerio de Salud Pública, si su situación lo justifica.',
  },
  {
    id: 'fotos-y-opiniones',
    question: '¿De dónde salen las fotos, los servicios y las opiniones?',
    answer:
      'Las fotos y los servicios son del sitio web del residencial, y sólo los tienen los que publican uno. El puntaje y las opiniones son de Google Maps, escritas por sus usuarios. No comprobamos ninguna de las dos cosas: sirven para saber a quién llamar, no para elegir sin visitarlo.',
  },
  {
    id: 'corregir',
    question: '¿Es tu residencial y hay un dato mal?',
    answer:
      'El estado y la dirección son los que publican los ministerios, así que conviene corregirlos también ahí. Escribinos desde la página de contacto y lo arreglamos, sacamos las fotos o sacamos la ficha. Nadie paga por aparecer.',
    link: { label: 'Ir a contacto.', to: '/contacto' },
  },
]

export const RESIDENCIALES_NEXT: PageLink[] = [
  {
    to: '/guias/viviendas-para-jubilados-bps-uruguay',
    label: 'Viviendas del BPS para jubilados',
    note: 'Quién puede pedir una vivienda, el subsidio de alquiler o el cupo cama',
  },
  {
    to: '/pension-a-la-vejez-uruguay',
    label: 'Pensión a la vejez',
    note: 'Para mayores de 70 años sin ingresos suficientes, y cuánto se cobra',
  },
  {
    to: '/jubilacion-por-incapacidad-uruguay',
    label: 'Jubilación por incapacidad',
    note: 'Qué pide el BPS cuando ya no se puede trabajar',
  },
]

/** Las tres listas que se unen; en las páginas de zona son las únicas fuentes. */
export const RESIDENCIALES_LIST_SOURCES: PageSource[] = [
  {
    label: 'Listas de residenciales habilitados y con certificado de registro',
    url: 'https://www.gub.uy/ministerio-salud-publica/comunicacion/comunicados/listado-residenciales-habilitados-certificados-msp-alojan-personas-mayores',
    publisher: 'MSP',
  },
  {
    label: 'Establecimientos con certificado social, por departamento',
    url: 'https://www.gub.uy/ministerio-desarrollo-social/etiqueta/otros/establecimientos-larga-estadia-para-personas-mayores-certificado-social',
    publisher: 'MIDES',
  },
  {
    label: 'Establecimientos con certificado de registro, datos abiertos',
    url: 'https://catalogodatos.gub.uy/dataset/c6073df1-cd1f-4f72-b123-6293a8336b94',
    publisher: 'MSP',
  },
]
export const RESIDENCIALES_SOURCES: PageSource[] = [
  ...RESIDENCIALES_LIST_SOURCES,
  {
    label: 'Decreto 356/016, que regula los residenciales',
    url: RESIDENCIALES_DECRETO,
    publisher: 'IMPO',
  },
  {
    label: 'Ley 17.066, régimen de los residenciales',
    url: 'https://www.impo.com.uy/bases/leyes/17066-1998',
    publisher: 'IMPO',
  },
  { label: 'Cupo cama', url: RESIDENCIALES_CUPO_CAMA, publisher: 'BPS' },
  {
    label: 'Atención a personas mayores en situación de abuso o maltrato',
    url: 'https://www.gub.uy/tramites/servicio-atencion-personas-mayores-situacion-abuso-yo-maltrato',
    publisher: 'MIDES',
  },
  {
    label: 'Precio mensual de los residenciales en Montevideo, agosto de 2026',
    url: RESIDENCIALES_PRECIOS,
    publisher: 'Red de Residenciales',
  },
  {
    label: 'Avisos de residenciales, con el precio que puso cada uno',
    url: RESIDENCIALES_AVISOS,
    publisher: 'Mercado Libre',
  },
]
