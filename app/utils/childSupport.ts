// app/utils/childSupport.ts
// Datos y aritmética de /pension-alimenticia-uruguay: cuánto es una pensión alimenticia en
// Uruguay, quién la debe, hasta cuándo, y qué palancas de DINERO existen cuando no se paga.
//
// POR QUÉ EXISTE: el sitio ya tiene el otro lado del mostrador —`/embargo-de-sueldo-uruguay`
// contesta cuánto te pueden descontar y con qué tope— y ninguna página contesta la pregunta que
// llega antes: cuánto es. La respuesta que circula («el 30 % del sueldo», «un tercio por hijo»)
// no está en ninguna norma uruguaya: el artículo 46 del Código de la Niñez y la Adolescencia
// manda fijarla en proporción a las posibilidades del obligado y a las necesidades del
// beneficiario, y eso lo resuelve el juez expediente por expediente.
//
// LO QUE ESTA PÁGINA CONTESTA Y NADIE MÁS: que la ley uruguaya escribe UN solo número, y es un
// piso, no un porcentaje. Cuando el tribunal no tiene información sobre los ingresos del
// obligado, el artículo 46 in fine le manda fijar igual «una prestación alimenticia universal de
// 1 BPC (una Base de Prestaciones y Contribuciones) por núcleo familiar como mínimo». No es lo
// que le corresponde a cada uno: es el piso de lo que un juez puede fijar a ciegas. Ese inciso
// entró con la Ley 20.212 de 06/11/2023 art. 646, así que es reciente y casi nadie lo cita.
//
// LA SEGUNDA COSA QUE NADIE JUNTA: la morosidad alimentaria es un problema BANCARIO. Inscripto
// alguien en el Registro Nacional de Actos Personales, Sección Interdicciones, el artículo 2 de
// la Ley 18.244 prohíbe a las instituciones de intermediación financiera otorgar o renovar
// créditos, abrir cuentas bancarias y emitir o renovar tarjetas de crédito a su favor. Eso NO es
// el Clearing —que es una base privada de la Ley 18.331 y no inhabilita a nadie— y confundirlos
// es el error más común: acá la inhabilitación la manda una ley y la comunica el BCU.
//
// LO QUE DELIBERADAMENTE NO SE PUBLICA:
//   - Ningún porcentaje «típico» ni «de referencia» del sueldo. No existe en la norma y no hay
//     estadística oficial publicada de cuotas fijadas; poner un número sería inventarlo.
//   - El tope de ingresos de la Defensoría Pública: el Poder Judicial no lo publica en su sitio.
//
// PURE module (sin Vue/Nuxt, imports relativos) para que la página, el sitemap y los tests en
// Node pelado lean lo mismo.
//
// FUENTES PRIMARIAS, verificadas el 2026-12-28 (lista completa en `CHILD_SUPPORT_SOURCES`):
//   - CNA (Ley 17.823) arts. 45 a 64. Código Penal art. 279 BIS. Ley 19.480 (registro del BPS).
//   - Ley 17.957 arts. 2 y 7 — Registro de deudores alimentarios morosos.
//   - Ley 18.244 arts. 1 y 2 — la inhabilitación financiera. (El art. 5 de la Ley 17.957 está
//     DEROGADO por esta ley: citarlo sería citar norma muerta.)
//   - Ley 17.829 art. 1 — prioridad de la retención por pensión alimenticia.

import { URUGUAY } from './calculators'

export interface ChildSupportSource {
  readonly label: string
  readonly url: string
}

/** Fecha en la que se contrastó todo este archivo contra las fuentes oficiales. */
export const CHILD_SUPPORT_VERIFIED_AT = '2026-12-28'

// ---------------------------------------------------------------------------
// El único número que la ley escribe
// ---------------------------------------------------------------------------

/**
 * Prestación alimenticia universal mínima, en BPC por NÚCLEO FAMILIAR, que el tribunal debe fijar
 * cuando no cuenta con información sobre los ingresos del obligado.
 * CNA art. 46 inciso final, en la redacción dada por la Ley 20.212 de 06/11/2023 art. 646.
 *
 * Ojo con leerlo mal: es un PISO para el caso de ingresos desconocidos, no la cuota que
 * corresponde ni un porcentaje. Con ingresos conocidos rige la proporcionalidad del inciso 3.º y
 * la cuota puede ser —y normalmente es— muy superior.
 */
export const UNIVERSAL_FLOOR_BPC = 1

/** El piso del art. 46 convertido a pesos con la BPC vigente. */
export function universalFloorUyu(bpc: number = URUGUAY.bpc): number {
  return Math.round(UNIVERSAL_FLOOR_BPC * bpc)
}

// ---------------------------------------------------------------------------
// Cómo se pide (CNA arts. 48, 49, 54, 58, 63 y 64; CGP arts. 294, 338 y 346)
// ---------------------------------------------------------------------------

export interface SupportStep {
  readonly title: string
  readonly text: string
}

export const CLAIM_STEPS: readonly SupportStep[] = [
  {
    title: 'Conseguí un abogado',
    text: 'Puede ser particular o de la Defensoría Pública de Familia, que pide una declaración jurada de ingresos y bienes.',
  },
  {
    title: 'Presentá la demanda en el juzgado',
    text: 'Elegís vos: el del domicilio del niño o el del demandado. No hace falta una conciliación previa.',
  },
  {
    title: 'El juez fija una pensión provisoria',
    text: 'La fija al recibir la demanda, sin esperar la sentencia.',
  },
  {
    title: 'El otro contesta y declara lo que gana',
    text: 'Tiene 30 días para contestar, con una declaración jurada de bienes e ingresos. Si miente, el caso pasa a la Fiscalía.',
  },
  {
    title: 'Audiencia y sentencia',
    text: 'El proceso se concentra en una sola audiencia. La pensión se debe desde el día de la demanda, no desde la sentencia.',
  },
]

/** Defensoría Pública de Familia de Montevideo, leída en poderjudicial.gub.uy. */
export const FAMILY_DEFENDER = {
  address: 'Av. Uruguay 941, Montevideo',
  phone: '1907, interno 8285',
  email: 'deffamiliaconsultas@poderjudicial.gub.uy',
  url: 'https://www.poderjudicial.gub.uy/institucional/defensorias-publicas',
} as const

// ---------------------------------------------------------------------------
// Cuándo cambia y cuándo termina (CNA arts. 48, 55 y 56)
// ---------------------------------------------------------------------------

export interface SupportChange {
  readonly key: string
  readonly label: string
  readonly detail: string
  readonly article: string
}

export const SUPPORT_CHANGES: readonly SupportChange[] = [
  {
    key: 'modificar',
    label: 'Subirla o bajarla',
    detail:
      'Se pide al juez cuando cambia lo que gana quien paga o lo que necesita el hijo. El cambio corre desde esa demanda, salvo que el juez disponga otra cosa.',
    article: 'CNA arts. 48 y 55',
  },
  {
    key: 'veintiuno',
    label: 'El hijo cumple 21',
    detail:
      'No se corta sola. Quien paga pide el cese en el mismo juzgado, con la partida de nacimiento. La otra parte tiene 20 días para oponerse.',
    article: 'CNA art. 56',
  },
  {
    key: 'dieciocho',
    label: 'Tiene entre 18 y 21 y se mantiene solo',
    detail: 'También puede terminar antes de los 21, pero lo tiene que decretar el juez.',
    article: 'CNA arts. 50 y 56',
  },
  {
    key: 'sinRecursos',
    label: 'Quien paga no puede pagar',
    detail:
      'Es una causa de cese, pero la decreta el juez. Dejar de pagar por cuenta propia acumula deuda.',
    article: 'CNA art. 56',
  },
]

// ---------------------------------------------------------------------------
// Qué es «alimentos» (CNA art. 46, incisos 1.º y 2.º)
// ---------------------------------------------------------------------------

export interface SupportItem {
  readonly key: string
  readonly label: string
  readonly detail: string
}

/**
 * Los conceptos que el art. 46 enumera. Importa listarlos porque «alimentos» se lee como comida
 * y la norma incluye salud, educación, cultura y recreación: una cuota que sólo cubre el
 * supermercado no está cubriendo lo que la ley llama alimentos.
 */
export const SUPPORT_COVERS: readonly SupportItem[] = [
  {
    key: 'sustento',
    label: 'Sustento',
    detail: 'La comida y lo que hace falta para el día a día del beneficiario.',
  },
  {
    key: 'habitacion',
    label: 'Habitación',
    detail: 'El techo: alquiler, gastos comunes y servicios de la vivienda donde vive.',
  },
  { key: 'vestimenta', label: 'Vestimenta', detail: 'Ropa y calzado, incluido el de la escuela.' },
  {
    key: 'salud',
    label: 'Salud',
    detail: 'Mutualista o cobertura, tickets, medicamentos y tratamientos.',
  },
  {
    key: 'educacion',
    label: 'Educación y profesión u oficio',
    detail:
      'La norma nombra por separado la educación y «los gastos necesarios para adquirir una profesión u oficio».',
  },
  {
    key: 'cultura',
    label: 'Cultura y recreación',
    detail:
      'Están escritas en el artículo, con todas las letras. No son un extra que se concede: integran el concepto legal.',
  },
  {
    key: 'embarazo',
    label: 'Embarazo y posparto',
    detail:
      'El inciso 2.º suma «los gastos de atención de la madre durante el embarazo, desde la concepción hasta la etapa del posparto».',
  },
]

// ---------------------------------------------------------------------------
// Quién la debe, y en qué orden (CNA art. 51)
// ---------------------------------------------------------------------------

export interface Obligor {
  /** 0 = obligado principal; 1..4 = el orden subsidiario del art. 51. */
  readonly rank: number
  readonly label: string
  readonly detail: string
}

/**
 * El orden de preferencia. Sólo se baja un escalón cuando el anterior es imposible o insuficiente:
 * los abuelos no deben nada mientras el padre o la madre puedan.
 */
export const OBLIGOR_ORDER: readonly Obligor[] = [
  {
    rank: 0,
    label: 'Los padres o adoptantes',
    detail:
      'Son los obligados principales. Recién si para ellos es imposible o insuficiente se pasa a la lista de abajo.',
  },
  {
    rank: 1,
    label: 'Los ascendientes más próximos',
    detail: 'Con preferencia los del progenitor obligado: primero los abuelos de ese lado.',
  },
  {
    rank: 2,
    label: 'El cónyuge, respecto de los hijos del otro',
    detail: 'Sólo si convive con el beneficiario.',
  },
  {
    rank: 3,
    label: 'El concubino, respecto de los hijos no comunes del otro',
    detail: 'Sólo si conviven todos formando una familia de hecho.',
  },
  {
    rank: 4,
    label: 'Los hermanos',
    detail: 'Con preferencia los de doble vínculo sobre los de vínculo simple.',
  },
]

// ---------------------------------------------------------------------------
// Caracteres de la obligación (CNA arts. 52 y 53)
// ---------------------------------------------------------------------------

export interface SupportTrait {
  readonly key: string
  readonly label: string
  readonly detail: string
  readonly article: string
}

/**
 * Las reglas que sorprenden. La cuarta es la excepción que se olvida: los caracteres del art. 52
 * valen para el derecho a pedir alimentos hacia adelante, y el art. 53 dice lo contrario para las
 * cuotas YA vencidas.
 */
export const SUPPORT_TRAITS: readonly SupportTrait[] = [
  {
    key: 'irrenunciable',
    label: 'No se puede renunciar ni ceder',
    detail:
      'El derecho a pedir alimentos no se transmite por causa de muerte, no se renuncia y no se vende ni se cede. Un acuerdo privado en el que alguien «renuncia a la pensión» no vale.',
    article: 'CNA art. 52 num. 1',
  },
  {
    key: 'inembargable',
    label: 'Lo que cobra el beneficiario no se embarga',
    detail:
      'Las pensiones alimenticias no son embargables: un acreedor del beneficiario no puede ir contra esa cuota.',
    article: 'CNA art. 52 num. 2',
  },
  {
    key: 'imprescriptible',
    label: 'No prescribe',
    detail:
      'El derecho a pedir alimentos es imprescriptible: no se pierde por dejar pasar el tiempo.',
    article: 'CNA art. 52 num. 3',
  },
  {
    key: 'atrasadas',
    label: 'Pero las cuotas atrasadas sí se pueden renunciar',
    detail:
      'Es la excepción expresa: las pensiones alimenticias ya vencidas pueden renunciarse, y el derecho a demandarlas se transmite por causa de muerte.',
    article: 'CNA art. 53',
  },
  {
    key: 'anticipada',
    label: 'Se paga por adelantado y en forma periódica',
    detail:
      'Puede ser en dinero, en especie o de las dos formas. El obligado puede pedir rendición de cuentas de los gastos, y el juez aprecia si le da trámite.',
    article: 'CNA art. 47',
  },
]

// ---------------------------------------------------------------------------
// Si no la pagan
// ---------------------------------------------------------------------------

export interface NonPaymentLever {
  readonly key: string
  readonly label: string
  readonly norm: string
  readonly detail: string
  /** Ruta interna del sitio que desarrolla esta palanca, si existe. */
  readonly to?: string
}

/** Tope de la retención mensual por alimentos, como parte de los ingresos (CNA art. 59). */
export const MAX_WITHHOLDING_SHARE = 1 / 2

/** Código Penal art. 279 BIS, en la redacción de la Ley 19.580 art. 90. */
export const PENAL_MONTHS = { min: 3, max: 12 } as const

export const NON_PAYMENT_LEVERS: readonly NonPaymentLever[] = [
  {
    key: 'prioridad',
    label: 'La retención sobre el sueldo va primero que todo lo demás',
    norm: 'Ley 17.829, art. 1',
    detail:
      'La empresa descuenta la pensión antes que la garantía de alquiler, la cuota sindical o un préstamo. El juez puede ordenar retener hasta la mitad de los ingresos por mes, según cuántos hijos son y qué necesitan (CNA art. 59).',
    to: '/embargo-de-sueldo-uruguay',
  },
  {
    key: 'embargo',
    label: 'El embargo llega más lejos que en cualquier otra deuda',
    norm: 'CGP (Ley 15.982), art. 381 num.\u00A01',
    detail:
      'El sueldo es, por regla, inembargable, y un acreedor común no lo toca aunque tenga sentencia. La pensión alimenticia es una de las dos excepciones tasadas, y cuando es de menores o incapaces servida por sus ascendientes el tope sube a la mitad.',
    to: '/embargo-de-sueldo-uruguay',
  },
  {
    key: 'registro',
    label: 'El registro de morosos le cierra el banco',
    norm: 'Ley 17.957 y Ley 18.244',
    detail:
      'Inscripto en el Registro Nacional de Actos Personales, Sección Interdicciones, las instituciones de intermediación financiera no pueden otorgarle ni renovarle créditos, abrirle cuentas bancarias ni emitirle o renovarle tarjetas de crédito.',
  },
  {
    key: 'libreta',
    label: 'Sin libreta de conducir y sin salir del país',
    norm: 'CNA (Ley 17.823), art. 60',
    detail:
      'El juez puede suspenderle la libreta de conducir por hasta seis meses, cerrarle las fronteras y embargarle bienes, incluidos los muebles de la casa. Son medidas que decide en cada caso.',
  },
  {
    key: 'penal',
    label: `Puede ser delito: de ${PENAL_MONTHS.min} a ${PENAL_MONTHS.max} meses de prisión`,
    norm: 'Código Penal, art. 279 BIS, y CNA art. 57',
    detail:
      'Si el juez ya lo intimó y no paga sin causa justificada, el juzgado avisa a la Fiscalía. La pena no es automática: el delito exige que la omisión sea intencional y ponga en peligro la salud del hijo.',
  },
]

// ---------------------------------------------------------------------------
// El registro de deudores alimentarios morosos
// ---------------------------------------------------------------------------

export interface RegistryRule {
  readonly key: string
  readonly label: string
  readonly detail: string
  readonly article: string
}

/** Cuántas cuotas hay que adeudar para que proceda la inscripción (Ley 17.957 art. 2 num. 2). */
export const REGISTRY_OVERDUE_INSTALMENTS = 3

/** Duración de la inscripción, en años, con baja de oficio al vencer (Ley 17.957 art. 7). */
export const REGISTRY_YEARS = 5

export const REGISTRY_RULES: readonly RegistryRule[] = [
  {
    key: 'cuando',
    label: `Cuándo procede: más de ${REGISTRY_OVERDUE_INSTALMENTS} cuotas adeudadas`,
    detail:
      'Adeudar más de tres cuotas, enteras o en parte, provisorias o definitivas. La pensión tiene que estar fijada por sentencia firme o por un acuerdo que aprobó el juez, para un menor de 21 años o una persona con discapacidad de cualquier edad.',
    article: 'Ley 17.957 art. 2, en la redacción dada por la Ley 20.212',
  },
  {
    key: 'intimacion',
    label: 'Nunca de sorpresa: primero hay intimación judicial',
    detail:
      'La inscripción exige intimación judicial previa, y no procede si el obligado acredita carecer transitoriamente de recursos para pagar. Tampoco procede si antes había pedido que le bajen o le quiten la pensión y el juez todavía no resolvió.',
    article: 'Ley 17.957 art. 2',
  },
  {
    key: 'consecuencia',
    label: 'La consecuencia es financiera',
    detail:
      'El Registro comunica al Banco Central del Uruguay y a la Auditoría Interna de la Nación dentro de los treinta días corridos, y esas instituciones avisan a las que regulan. Recibida la comunicación, no pueden otorgar ni renovar créditos, abrir cuentas bancarias ni emitir o renovar tarjetas de crédito a favor del inscripto.',
    article: 'Ley 18.244 arts.\u00A01\u00A0y\u00A02',
  },
  {
    key: 'duracion',
    label: `Dura ${REGISTRY_YEARS} años, o hasta que se pague`,
    detail:
      'La inscripción tiene una duración de cinco años y al vencer se da de baja de oficio. Si se prueba el pago, o si lo pide quien la había solicitado, el juez la da de baja enseguida. Si a los cinco años sigue la deuda, puede ordenar que lo inscriban otra vez.',
    article: 'Ley 17.957 art. 7',
  },
]

// ---------------------------------------------------------------------------
// Lo que esta página se niega a publicar
// ---------------------------------------------------------------------------

export interface WithheldClaim {
  readonly key: string
  readonly claim: string
  readonly why: string
}

/**
 * La lista es contenido, no una nota al pie: el visitante llega buscando exactamente el primer
 * ítem, y decirle que no existe es el dato.
 */
export const CHILD_SUPPORT_NOT_PUBLISHED: readonly WithheldClaim[] = [
  {
    key: 'porcentaje',
    claim: 'Un porcentaje del sueldo («el 30 %», «un tercio», «20 % por hijo»).',
    why: 'Ninguna norma uruguaya lo fija. El art. 46 manda proporcionalidad entre posibilidades del obligado y necesidades del beneficiario, y eso se resuelve caso por caso.',
  },
  {
    key: 'montoTipico',
    claim: 'Un monto «promedio» o «de referencia» en pesos.',
    why: 'No hay estadística oficial publicada de cuotas fijadas. Un número redondo acá sería inventado, y funcionaría como ancla en una negociación real.',
  },
  {
    key: 'defensoria',
    claim: 'Hasta cuánto podés ganar para que te atienda la Defensoría Pública.',
    why: 'El Poder Judicial pide una declaración jurada de ingresos y bienes, pero no encontramos el tope vigente en su sitio. Preguntalo por teléfono antes de ir.',
  },
]

// ---------------------------------------------------------------------------
// FAQ
// ---------------------------------------------------------------------------

export interface ChildSupportFaq {
  readonly question: string
  readonly answer: string
}

export const CHILD_SUPPORT_FAQ: readonly ChildSupportFaq[] = [
  {
    question: '¿Qué porcentaje del sueldo es la pensión alimenticia en Uruguay?',
    answer:
      'Ninguno fijo. El artículo 46 del Código de la Niñez y la Adolescencia manda que la prestación sea proporcional a las posibilidades económicas del obligado y a las necesidades del beneficiario, y el juez la fija en cada caso. El porcentaje que circula no está en la ley.\n' +
      '- Lo que sí tiene tope: se puede retener hasta la mitad de los ingresos por mes (CNA art. 59).',
  },
  {
    question: '¿Hay que hacer algún trámite en el BPS para cobrarla?',
    answer:
      'No. El juzgado le manda la orden al BPS y el BPS avisa a la empresa, que retiene la plata.\n' +
      '- Si cambia de trabajo: el BPS avisa a la empresa nueva, sin otro trámite.\n' +
      '- Si la empresa no paga: se reclama a la empresa o por el juzgado, con tu abogado.',
  },
  {
    question: '¿Desde cuándo se debe la pensión?',
    answer:
      'Desde el día en que se presenta la demanda, no desde la sentencia (CNA art. 48). Si la acordaron sin juicio, desde la fecha que pactaron.',
  },
  {
    question: '¿Sirve un acuerdo firmado entre los padres?',
    answer:
      'Conviene que lo apruebe el juez. Una transacción sobre pensiones futuras, donde cada parte cede algo, no tiene efecto hasta que el juez la aprueba (CNA art. 54). Además, sin esa aprobación no hay retención por el BPS ni registro de deudores.',
  },
  {
    question: '¿Se puede ir preso por no pagar la pensión?',
    answer: `Puede pasar, pero no es automático. El artículo 279 BIS del Código Penal castiga con ${PENAL_MONTHS.min} a ${PENAL_MONTHS.max} meses de prisión a quien omite a propósito sus deberes de asistencia y pone en peligro la salud del hijo. Usar maniobras para no pagar es un agravante.`,
  },
  {
    question: '¿Hay un mínimo legal?',
    answer: `Sí, pero sólo para un caso: cuando el tribunal no cuenta con información sobre los ingresos del obligado, debe fijar igual una prestación alimenticia universal de ${UNIVERSAL_FLOOR_BPC} BPC por núcleo familiar como mínimo (CNA art. 46 in fine, redacción de la Ley 20.212 de 2023). Es un piso para decidir a ciegas, no la cuota que corresponde.`,
  },
  {
    question: '¿Hasta qué edad se paga?',
    answer:
      'Son acreedores los niños y adolescentes, y también los mayores de dieciocho y menores de veintiún años que no dispongan de medios de vida propios y suficientes para su congrua y decente sustentación (CNA art. 50).',
  },
  {
    question: '¿Los abuelos tienen que pagar?',
    answer:
      'Sólo si para los padres o adoptantes es imposible o insuficiente. Ahí el artículo 51 llama a los ascendientes más próximos, con preferencia los del progenitor obligado. Si hay varios obligados del mismo grado, la obligación se divide en proporción a la capacidad económica de cada uno.',
  },
  {
    question: '¿Se corta sola cuando el hijo cumple 21?',
    answer:
      'No. Quien paga tiene que pedir el cese en el juzgado que la fijó, con la partida de nacimiento. Mientras el juez no lo decrete, la retención sigue (CNA art. 56).',
  },
  {
    question: '¿Se puede renunciar a la pensión en un acuerdo entre las partes?',
    answer:
      'El derecho a pedir alimentos no puede renunciarse ni cederse (CNA art. 52). La excepción es puntual: las cuotas ya atrasadas sí pueden renunciarse, y el derecho a demandarlas se transmite por causa de muerte (CNA art. 53).',
  },
  {
    question: '¿Qué pasa si el obligado no paga?',
    answer:
      `Se le puede retener o embargar el sueldo y, si adeuda más de ${REGISTRY_OVERDUE_INSTALMENTS} cuotas con intimación judicial previa, procede la inscripción en el registro de deudores alimentarios morosos.\n` +
      '- Retención judicial: la que es por pensión alimenticia tiene prioridad sobre cualquier otra retención del sueldo (Ley 17.829 art. 1).\n' +
      '- Embargo: puede llegar a la mitad cuando la pensión es de menores servida por sus ascendientes (CGP art. 381).\n' +
      `- Efecto del registro: durante ${REGISTRY_YEARS} años ningún banco puede darle crédito, abrirle cuenta ni emitirle tarjeta (Leyes 17.957 y 18.244).\n` +
      '- Otras medidas del juez: suspender la libreta de conducir hasta seis meses y cerrar las fronteras (CNA art. 60).',
  },
  {
    question: '¿El registro de deudores alimentarios morosos es el Clearing?',
    answer:
      'No. El Clearing de Informes es una base privada regida por la Ley 18.331 que informa antecedentes pero no inhabilita a nadie. El registro de deudores alimentarios morosos es la Sección Interdicciones del Registro Nacional de Actos Personales, y la prohibición de dar crédito, abrir cuentas y emitir tarjetas la manda el artículo 2 de la Ley 18.244.',
  },
]

// ---------------------------------------------------------------------------
// Fuentes
// ---------------------------------------------------------------------------

export const CHILD_SUPPORT_SOURCES: readonly ChildSupportSource[] = [
  {
    label:
      'Código de la Niñez y la Adolescencia (Ley 17.823), art. 46 — concepto de alimentos, proporcionalidad y el piso de 1 BPC',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/46',
  },
  {
    label: 'CNA art. 47 — forma de la prestación: periódica, anticipada y con rendición de cuentas',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/47',
  },
  {
    label: 'CNA art. 48 — se debe desde la demanda; art. 49 — la pensión provisoria',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/48',
  },
  {
    label: 'CNA art. 50 — beneficiarios: niños, adolescentes y mayores de 18 y menores de 21',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/50',
  },
  {
    label: 'CNA art. 51 — sujetos obligados y orden de preferencia',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/51',
  },
  {
    label: 'CNA art. 52 — irrenunciable, inembargable e imprescriptible',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/52',
  },
  {
    label: 'CNA art. 53 — las pensiones atrasadas sí pueden renunciarse',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/53',
  },
  {
    label: 'CNA art. 55 — aumento y reducción cuando cambia la situación',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/55',
  },
  {
    label: 'CNA art. 56 — cuándo termina y cómo se pide el cese a los 21 años',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/56',
  },
  {
    label: 'CNA art. 57 — intimación judicial y aviso a la Fiscalía',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/57',
  },
  {
    label: 'CNA art. 58 — qué cuenta como ingreso y la declaración jurada',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/58',
  },
  {
    label: 'CNA art. 59 — hasta la mitad de los ingresos; art. 60 — libreta, fronteras y embargo',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/60',
  },
  {
    label: 'CNA art. 64 — qué juzgado es competente',
    url: 'https://www.impo.com.uy/bases/codigo-ninez-adolescencia/17823-2004/64',
  },
  {
    label: 'Código Penal, art. 279 BIS — omisión de los deberes de la patria potestad',
    url: 'https://www.impo.com.uy/bases/codigo-penal/9155-1933/279-BIS',
  },
  {
    label: 'Ley 19.480 — el registro de obligados alimentarios del BPS y la retención',
    url: 'https://www.impo.com.uy/bases/leyes/19480-2017',
  },
  {
    label: 'BPS — registro de pensiones alimenticias (RENOA): cómo funciona la retención',
    url: 'https://www.bps.gub.uy/19135/registro-de-pensiones-alimenticias-para-menores-y-mayores-con-discapacidad.html',
  },
  {
    label: 'BPS — reclamos de retención judicial por pensión alimenticia',
    url: 'https://www.bps.gub.uy/20153/reclamos-de-retencion-judicial-por-pension-alimenticia.html',
  },
  {
    label: 'Poder Judicial — Defensorías Públicas de todo el país, con dirección y teléfono',
    url: 'https://www.poderjudicial.gub.uy/institucional/defensorias-publicas',
  },
  {
    label:
      'Ley 17.957 — registro de deudores alimentarios morosos: art. 2 (más de tres cuotas) y art. 7 (cinco años)',
    url: 'https://www.impo.com.uy/bases/leyes/17957-2006',
  },
  {
    label:
      'Ley 18.244, arts. 1 y 2 — comunicación al BCU y prohibición de crédito, cuentas y tarjetas',
    url: 'https://www.impo.com.uy/bases/leyes/18244-2007',
  },
  {
    label:
      'Ley 17.829, art. 1 — la retención por pensión alimenticia tiene prioridad sobre las demás',
    url: 'https://www.impo.com.uy/bases/leyes/17829-2004',
  },
  {
    label: 'Código General del Proceso (Ley 15.982), art. 381 — topes del embargo sobre el sueldo',
    url: 'https://www.impo.com.uy/bases/codigo-general-proceso/15982-1988/381',
  },
  {
    label: 'CGP art. 294 — sin conciliación previa; arts. 338 y 346 — plazo y audiencia única',
    url: 'https://www.impo.com.uy/bases/codigo-general-proceso/15982-1988/346',
  },
]
