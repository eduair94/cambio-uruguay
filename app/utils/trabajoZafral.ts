// app/utils/trabajoZafral.ts
// Datos de /trabajo-zafral-uruguay: qué le corresponde a quien entra a trabajar por una zafra o una
// temporada, partida por partida.
//
// POR QUÉ EXISTE. El sitio contesta hace tiempo cada partida por separado —el aguinaldo
// (/cuando-se-cobra-el-aguinaldo-uruguay), la licencia y el salario vacacional
// (/salario-vacacional-uruguay), la indemnización (/indemnizacion-por-despido-uruguay) y el seguro
// de paro (/seguro-de-paro-uruguay)— y todas lo contestan para la relación laboral COMÚN. Quien
// entra en noviembre a un balneario, a un comercio por las fiestas o a una zafra agrícola no busca
// ninguna de esas páginas: busca «trabajo zafral» y necesita saber en qué se parece y en qué no.
// La respuesta es una combinación concreta que ninguna de las cuatro da, y tiene una excepción que
// el resto del sitio no nombraba en ninguna parte: la palabra «zafral» aparecía UNA sola vez en
// todo `app/`, de pasada, en /cuando-me-puedo-jubilar-uruguay.
//
// EL DATO NUEVO, Y ES EL QUE MÁS CAMBIA LA DECISIÓN: el MTSS enumera a los zafrales entre los que
// NO tienen derecho a indemnización por despido. Es su propia página de «Despido (régimen común)»,
// leída el 2026-11-30: «No tienen derecho a indemnización: los trabajadores zafrales; los
// contratados para tareas transitorias; los contratados a término.» `utils/despido.ts` no lo decía
// —su catálogo gradúa la indemnización de quien SÍ tiene derecho— y es justo lo que un zafral
// necesita saber antes de que la temporada termine.
//
// LAS DEMÁS PARTIDAS NO SE REESCRIBEN ACÁ. Cada fila toma su regla de los catálogos que ya están
// verificados: `LICENCIA_BASE_DIAS` y el hito de la licencia proporcional de `salarioVacacional.ts`,
// `aguinaldoProporcional` de `aguinaldo.ts`, `JORNALES_MINIMOS_EN_EL_ANIO` de `despido.ts` y la fila
// del jornalero de `REQUIREMENTS` en `unemploymentBenefit.ts`. Así la página no es un texto paralelo
// que pueda separarse en silencio de las cuatro que ya existen; `tests/unit/trabajoZafral.test.ts`
// lo vigila en los dos sentidos.
//
// LO QUE ESTA PÁGINA DELIBERADAMENTE NO AFIRMA:
//
//   1. NINGÚN MONTO. Acá no hay un peso: lo que cobra cada persona sale de su jornal y de los días
//      que trabajó, y las calculadoras del sitio ya lo resuelven con los datos de cada recibo.
//   2. Qué dice NINGÚN convenio en particular. Varios grupos de Consejo de Salarios tienen
//      categorías y partidas propias para la zafra, y hay convenios que excluyen expresamente a los
//      zafrales de una partida extraordinaria. Publicarlos pide leer y fechar cada uno (son decenas
//      de grupos y subgrupos), así que la página dice dónde está el convenio y cómo preguntar.
//   3. Si un contrato rotulado «zafral» que se repite año tras año deja de serlo. Es una discusión
//      que resuelven la inspección o la justicia caso por caso, y ninguna fuente primaria la cierra
//      en una regla general; la página manda a la consulta gratuita del MTSS en vez de inventarla.
//   4. El régimen rural y el servicio doméstico, que tienen otros períodos y otras cantidades para
//      el seguro de paro. La fila del paro nombra el caso de industria y comercio y remite a
//      /seguro-de-paro-uruguay, que publica los cinco regímenes con su fuente.
//
// FUENTES PRIMARIAS, verificadas el 2026-11-30 (ver ZAFRAL_SOURCES):
//   - MTSS, «Despido (régimen común)» — los zafrales, los contratados para tareas transitorias y los
//     contratados a término no tienen derecho a indemnización; el jornalero necesita 100 jornales.
//   - MTSS, «Régimen de licencia» — 20 días; el derecho nace con 1 año, 24 quincenas o 52 semanas;
//     sin el año «se ajustará al año civil y se le otorgará lo que pueda corresponderle por tiempo
//     trabajado hasta el 31 de diciembre».
//   - IMPO, Ley 12.590 (licencia anual), Ley 16.101 (salario vacacional) y Ley 12.840 (aguinaldo).
//   - BPS, subsidio por desempleo por despido — los requisitos del jornalero.
//   - BPS, codificador para contribuyentes — «Zafral, temporario o por temporada» es una categoría
//     de registro del propio BPS, no una etiqueta del empleador.

import { aguinaldoProporcional } from './aguinaldo'
import { JORNALES_MINIMOS_EN_EL_ANIO } from './despido'
import { LICENCIA_BASE_DIAS } from './salarioVacacional'
import { REQUIREMENTS } from './unemploymentBenefit'

export interface ZafralSource {
  readonly label: string
  readonly url: string
}

/** Fecha en la que se contrastó todo lo de este archivo contra las fuentes oficiales. */
export const ZAFRAL_VERIFIED_AT = '2026-11-30'

/** La idea que ordena la página: lo único que cambia es una de las cinco partidas. */
export const ZAFRAL_CORE_IDEA =
  'Un contrato zafral o de temporada no es un trabajo con menos derechos: es un trabajo con fecha de fin.\n' +
  '- Lo que se cobra igual: las partidas que se generan por tiempo trabajado (aguinaldo, licencia y salario vacacional), en la proporción que corresponda.\n' +
  '- Lo que cambia: la indemnización por despido. El MTSS pone a los zafrales entre quienes no tienen derecho a cobrarla, porque el contrato termina cuando termina la zafra y eso no es un despido.'

/** El requisito del jornalero de industria y comercio, tomado del catálogo del seguro de paro. */
const PARO_JORNALERO = REQUIREMENTS.find(requisito =>
  /por jornal/i.test(requisito.label)
) as (typeof REQUIREMENTS)[number]

export interface ZafralPartida {
  readonly id: string
  /** Cómo se llama la partida en el recibo o en la liquidación. */
  readonly partida: string
  /** La respuesta corta: sí, no, o depende. */
  readonly corresponde: 'si' | 'no' | 'depende'
  /** Una línea para la tarjeta, sin jerga. */
  readonly corta: string
  /** La regla, con la norma o el organismo que la escribe. */
  readonly regla: string
  /** La página del sitio que ya la explica entera, o `null` si no hay. */
  readonly pagina: string | null
}

/**
 * Las cinco partidas, en el orden en que las cobra alguien que termina una temporada: primero las
 * tres que se liquidan con el último sueldo, después la que no existe y al final la del BPS.
 */
export const ZAFRAL_PARTIDAS: readonly ZafralPartida[] = Object.freeze([
  {
    id: 'aguinaldo',
    partida: 'Aguinaldo (sueldo anual complementario)',
    corresponde: 'si',
    corta: 'Sí, la parte proporcional a lo que cobraste.',
    regla:
      'El aguinaldo es la doceava parte de lo percibido en dinero en el período, y la Ley 12.840 (art. 3) manda pagar la parte proporcional cuando la relación laboral termina antes de que se cumpla, salvo despido por notoria mala conducta. No hace falta antigüedad: el año que el art. 6 exigió fue sólo para el aguinaldo de 1960.',
    pagina: '/cuando-se-cobra-el-aguinaldo-uruguay',
  },
  {
    id: 'licencia',
    partida: 'Licencia anual',
    corresponde: 'si',
    corta: `Sí, pero casi nunca los ${LICENCIA_BASE_DIAS} días enteros: se ajusta al año civil.`,
    regla: `Los ${LICENCIA_BASE_DIAS} días enteros se generan al computar 1 año, 24 quincenas o 52 semanas de trabajo. Quien no llegó a ese período, dice el MTSS, «se ajustará al año civil y se le otorgará lo que pueda corresponderle por tiempo trabajado» hasta el 31 de diciembre. Al terminar el contrato se liquida la licencia generada y no gozada.`,
    pagina: '/salario-vacacional-uruguay',
  },
  {
    id: 'vacacional',
    partida: 'Salario vacacional',
    corresponde: 'si',
    corta: 'Sí, en proporción a los días de licencia generados.',
    regla:
      'La «suma para el mejor goce de la licencia» es como mínimo el 100 % del jornal líquido de vacaciones y se paga en proporción a los días (Ley 16.101, arts. 4 y 5). Está libre de aportes a la seguridad social (Decreto 615/989, art. 4), pero el IRPF la alcanza.',
    pagina: '/salario-vacacional-uruguay',
  },
  {
    id: 'despido',
    partida: 'Indemnización por despido',
    corresponde: 'no',
    corta: 'No. El MTSS lo dice con esa palabra: los zafrales no tienen derecho.',
    regla: `La página de despido del régimen común del MTSS enumera quiénes no tienen derecho a indemnización y abre la lista con «los trabajadores zafrales», seguidos de los contratados para tareas transitorias y los contratados a término. Y para un jornalero que no es zafral el derecho tampoco es automático: necesita más de ${JORNALES_MINIMOS_EN_EL_ANIO} jornales en el año (Ley 12.597).`,
    pagina: '/indemnizacion-por-despido-uruguay',
  },
  {
    id: 'paro',
    partida: 'Seguro de paro',
    corresponde: 'depende',
    corta: 'Depende de los jornales: una temporada sola rara vez alcanza.',
    regla: `El requisito del jornalero de industria y comercio es acumulativo, no una alternativa: ${PARO_JORNALERO.detail} Una única temporada corta se queda abajo; dos zafras registradas dentro de los mismos 12 meses pueden llegar.`,
    pagina: '/seguro-de-paro-uruguay',
  },
])

/** Lo que hay que mirar en el propio recibo o en el BPS antes de que termine la temporada. */
export interface ZafralChequeo {
  readonly id: string
  readonly titulo: string
  readonly detalle: string
}

export const ZAFRAL_CHEQUEOS: readonly ZafralChequeo[] = Object.freeze([
  {
    id: 'alta',
    titulo: 'Que estés en la nómina del BPS, desde el primer día',
    detalle:
      '«Zafral, temporario o por temporada» es una categoría del propio codificador del BPS: el empleador la declara al dar el alta. Si no estás en ninguna nómina no hay aportes, no hay historia laboral y no hay jornales para el seguro de paro, y eso se reclama aparte.',
  },
  {
    id: 'ano-civil',
    titulo: 'Qué día empezaste, porque la licencia se corta el 31 de diciembre',
    detalle:
      'La licencia de quien no completó el año se ajusta al año civil. Una temporada que arranca en noviembre y termina en marzo genera, entonces, dos tramos: lo que corresponde hasta el 31 de diciembre y lo del año siguiente.',
  },
  {
    id: 'convenio',
    titulo: 'Qué dice el convenio de tu grupo',
    detalle:
      'Varios grupos de Consejo de Salarios tienen categorías, laudos y partidas propias para la zafra, y algunos convenios excluyen expresamente a los zafrales de una partida extraordinaria. El mínimo de tu categoría es el laudo de tu grupo, no el Salario Mínimo Nacional.',
  },
  {
    id: 'plazo',
    titulo: 'Cuánto tiempo tenés para reclamar',
    detalle:
      'Los créditos laborales prescriben: un año desde que terminó la relación laboral y cinco desde que cada partida se hizo exigible (Ley 18.091). La consulta en el MTSS es gratuita y no hace falta abogado para iniciar una conciliación previa.',
  },
])

export interface ZafralFaq {
  readonly question: string
  readonly answer: string
}

export const ZAFRAL_FAQ: readonly ZafralFaq[] = Object.freeze([
  {
    question: '¿Un trabajador zafral cobra aguinaldo?',
    answer:
      'Sí. El aguinaldo es la doceava parte de lo percibido en dinero en el período y la Ley 12.840 (art. 3) manda liquidar la parte proporcional cuando la relación laboral termina antes de que el período se cumpla, salvo despido por notoria mala conducta. No se exige antigüedad mínima.',
  },
  {
    question: '¿Me tienen que pagar indemnización cuando termina la zafra?',
    answer:
      'No. La página de despido del régimen común del MTSS enumera a «los trabajadores zafrales» entre quienes no tienen derecho a indemnización, junto con los contratados para tareas transitorias y los contratados a término: el contrato termina en la fecha prevista y eso no es un despido. Lo que sí se liquida es el aguinaldo, la licencia generada y no gozada y su salario vacacional.',
  },
  {
    question: '¿Cuántos días de licencia genera una temporada?',
    answer: `Los ${LICENCIA_BASE_DIAS} días enteros se generan al computar 1 año, 24 quincenas o 52 semanas de trabajo. Sin ese período, el MTSS dice que la licencia «se ajustará al año civil y se le otorgará lo que pueda corresponderle por tiempo trabajado» hasta el 31 de diciembre, y al terminar el contrato se paga la licencia generada y no gozada con su salario vacacional.`,
  },
  {
    question: '¿Puedo cobrar seguro de paro al terminar la temporada?',
    answer: `Depende de los jornales registrados, no del tipo de contrato. Para el jornalero de industria y comercio los dos requisitos van juntos: ${PARO_JORNALERO.detail} Una sola temporada corta normalmente no alcanza; dos zafras dentro de los mismos 12 meses pueden llegar. El régimen rural y el servicio doméstico piden otros períodos y otras cantidades.`,
  },
  {
    question: '¿El contrato zafral tiene que estar por escrito?',
    answer:
      'Lo que no puede faltar es el registro: el BPS tiene una categoría propia para el trabajador «zafral, temporario o por temporada» y el empleador la declara al dar el alta en la nómina. Si no apareces en ninguna nómina no hay aportes ni jornales computados, y eso se reclama ante la Inspección General del Trabajo y ante el BPS.',
  },
])

/** El recordatorio que la página repite al final: esto no reemplaza una consulta. */
export const ZAFRAL_DISCLAIMER =
  'Esto es una explicación de lo que publican el MTSS, el BPS y los textos vigentes de IMPO, no asesoramiento legal: cada grupo de actividad tiene su convenio y cada caso sus detalles. La consulta en el MTSS es gratuita.'

export const ZAFRAL_SOURCES: readonly ZafralSource[] = Object.freeze([
  {
    label:
      'MTSS — «Despido (régimen común)»: «No tienen derecho a indemnización: los trabajadores zafrales; los contratados para tareas transitorias; los contratados a término»',
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/institucional/derecho-laboral-uruguayo/despido-regimen-comun',
  },
  {
    label:
      'MTSS — «Régimen de licencia»: los 20 días, el año / 24 quincenas / 52 semanas y el ajuste al año civil hasta el 31 de diciembre',
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/institucional/derecho-laboral-uruguayo/regimen-licencia',
  },
  {
    label: 'IMPO — Ley 12.590, licencia anual (arts. 1, 2 y 10)',
    url: 'https://www.impo.com.uy/bases/leyes/12590-1958',
  },
  {
    label: 'IMPO — Ley 16.101, suma para el mejor goce de la licencia (arts. 4 y 5)',
    url: 'https://www.impo.com.uy/bases/leyes/16101-1989',
  },
  {
    label:
      'IMPO — Ley 12.840, sueldo anual complementario: plazo, base y proporcionalidad al egreso',
    url: 'https://www.impo.com.uy/bases/leyes/12840-1960',
  },
  {
    label: 'IMPO — Ley 12.597, indemnización del jornalero y el mínimo de jornales en el año',
    url: 'https://www.impo.com.uy/bases/leyes/12597-1958',
  },
  {
    label: 'IMPO — Ley 18.091, prescripción de los créditos laborales',
    url: 'https://www.impo.com.uy/bases/leyes/18091-2006',
  },
  {
    label: 'BPS — Subsidio por desempleo por despido: los requisitos del jornalero',
    url: 'https://www.bps.gub.uy/4802/subsidio-por-desempleo-por-despido.html',
  },
  {
    label:
      'BPS — Codificador para contribuyentes: «Zafral, temporario o por temporada» es una categoría de registro',
    url: 'https://www.bps.gub.uy/bps/file/18989/22/codificador-para-contribuyentes---version-38.pdf',
  },
  {
    label: 'BPS — Ingreso, egreso o modificación de actividad de un trabajador',
    url: 'https://www.bps.gub.uy/21473/ingreso-egreso-o-modificacion-de-actividad-de-un-trabajador.html',
  },
])

/**
 * Lo que se liquida al cerrar la temporada, para el bloque que cierra la página: las tres partidas
 * que sí se cobran, derivadas de `ZAFRAL_PARTIDAS` y no escritas de nuevo.
 */
export const ZAFRAL_SE_LIQUIDA = ZAFRAL_PARTIDAS.filter(
  partida => partida.corresponde === 'si'
).map(partida => partida.partida)

/**
 * El aguinaldo proporcional de lo cobrado en dinero durante la temporada. No se publica ningún
 * monto: existe para que la página pueda decir la REGLA con un ejemplo que el lector escribe, y
 * para que el test ate la cuenta a `aguinaldo.ts` en vez de reimplementarla.
 */
export function aguinaldoDeLaTemporada(cobradoEnDinero: number): number {
  return aguinaldoProporcional(cobradoEnDinero)
}
