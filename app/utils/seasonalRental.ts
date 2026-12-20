// app/utils/seasonalRental.ts
// El alquiler de temporada en Uruguay: qué contrato es, legalmente, y qué obligaciones nacieron
// con la Ley 20.352 para quien lo ofrece como alojamiento turístico.
//
// POR QUÉ EXISTE. El racimo de alquiler del sitio es el de mejor CTR y está casi entero —garantía,
// depósito, desalojo, clearing, pagar en efectivo, el crédito fiscal, los portales—, pero todo él
// habla del alquiler de vivienda permanente. El contrato de temporada es OTRO régimen, y la norma
// que lo define hoy —la Ley 20.352, de setiembre de 2024— no aparecía en ninguna página: su único
// rastro en el repositorio era un párrafo al pie de la calculadora de costo de vida
// (`utils/costOfLiving.ts`), que la cita para aclarar que esos contratos no entran en sus promedios.
//
// EL ÁNGULO PROPIO son dos cosas que ninguna caja de respuestas de Google da hoy:
//
//  1. QUÉ CONVIERTE A UN ALQUILER EN «DE TEMPORADA» NO ES EL VERANO NI EL NOMBRE DEL CONTRATO: es
//     el art. 28, lit. A del Decreto-Ley 14.219, con la redacción que le dio el art. 5 de la Ley
//     20.352 — inmueble en zona turística y plazo que no supere los 120 días. De ahí cuelga todo lo
//     demás, incluido el desalojo de quince días, que es el dato que decide una consulta.
//
//  2. QUIÉN TIENE QUE REGISTRARSE, CON EL DECRETO EN LA MANO. La ley (art. 3) manda inscribirse y
//     poner el número «en toda oferta»; el decreto que la reglamenta, firmado el 16/12/2026, dice
//     que entra quien cobra Y presta al menos un servicio adicional, y que limpiar antes y después o
//     entregar la llave no cuentan. Ese es el corte que decide la consulta del verano.
//
// LO QUE DELIBERADAMENTE NO SE PUBLICA (ver `SEASONAL_UNPUBLISHED`): el día exacto en que vence el
// plazo de 180 días (corre desde que el decreto salga en el Diario Oficial), el costo del trámite y
// ninguna lista de «zonas turísticas». La multa sí: la fija la Ley 19.253, art. 37, a la que remite
// el art. 11 del decreto.
//
// FUENTES, cotejadas el 2026-12-20 (lista completa en `SEASONAL_SOURCES`): impo.com.uy para los
// textos legales, el PDF firmado del decreto en presidencia.gub.uy y el trámite en gub.uy.
//
// MÓDULO PURO (sin Vue/Nuxt) para que vitest-node lo cargue con imports relativos.

import { aumJubFecha as formatSpanishDate } from './aumentoJubilaciones'

/** Fecha en la que se cotejó todo este archivo contra sus fuentes. */
export const SEASONAL_VERIFIED_AT = '2026-12-20'

/** La ruta de la página, en un solo lugar. */
export const SEASONAL_PATH = '/alquiler-de-temporada-uruguay'

/** El plazo máximo que el art. 28, lit. A del Decreto-Ley 14.219 le pone al contrato de temporada. */
export const SEASONAL_MAX_DAYS = 120

/** El plazo de desalojo que ese mismo literal fija para estos contratos. */
export const SEASONAL_EVICTION_DAYS = 15

/** Los años que la Ley 20.352 obliga a conservar los datos de los huéspedes. */
export const SEASONAL_GUEST_DATA_YEARS = 5

/** El día que se firmó el decreto que reglamenta la Ley 20.352. */
export const SEASONAL_DECREE_SIGNED_AT = '2026-12-16'

/** Días corridos que el art. 12 del decreto da a quien ya alquila para inscribirse sin sanción. */
export const SEASONAL_TRANSITION_DAYS = 180

/** Años de vigencia de la inscripción (decreto, art. 4). */
export const SEASONAL_REGISTRATION_YEARS = 3

/** Horas para cargar a cada huésped en el registro del Ministerio del Interior (decreto, art. 8, lit. i). */
export const SEASONAL_GUEST_REPORT_HOURS = 12

/** Tope de la multa del art. 37, lit. C de la Ley 19.253, en unidades indexadas (el doble si reincide). */
export const SEASONAL_MAX_FINE_UI = 50_000

export interface SeasonalSource {
  readonly id: string
  readonly label: string
  readonly url: string
  /** La fecha que la propia fuente muestra (promulgación, publicación o última actualización). */
  readonly shownAt?: string
}

const IMPO_ART_28 = 'https://www.impo.com.uy/bases/decretos-ley/14219-1974/28'
const IMPO_ART_76 = 'https://www.impo.com.uy/bases/decretos-ley/14219-1974/76'
const IMPO_LEY_20352 = 'https://www.impo.com.uy/bases/leyes/20352-2024'
const DECRETO_20352 = 'https://medios.presidencia.gub.uy/legal/2026/decretos/12/mintur_31_20.pdf'
const IMPO_19253_ART_37 = 'https://www.impo.com.uy/bases/leyes/19253-2014/37'
const MINTUR_TRAMITE = 'https://www.gub.uy/tramites/inscripcion-prestador-turistico-alojamientos'

export const SEASONAL_SOURCES: readonly SeasonalSource[] = Object.freeze([
  Object.freeze({
    id: 'impo-28',
    label:
      'IMPO — Decreto-Ley 14.219, art. 28, lit. A: la definición del contrato por temporada, el plazo de 120 días y el desalojo de quince',
    url: IMPO_ART_28,
    shownAt: '2024-09-19',
  }),
  Object.freeze({
    id: 'impo-76',
    label:
      'IMPO — Decreto-Ley 14.219, art. 76, lit. E: la excepción que permite pactar el precio en moneda extranjera',
    url: IMPO_ART_76,
  }),
  Object.freeze({
    id: 'impo-20352',
    label:
      'IMPO — Ley 20.352, «Regulación normativa para las actividades de alojamiento turístico en inmuebles»',
    url: IMPO_LEY_20352,
    shownAt: '2024-09-27',
  }),
  Object.freeze({
    id: 'decreto-20352',
    label:
      'Presidencia — Decreto que reglamenta la Ley 20.352: inscripción, fiscalización y control del hospedaje transitorio en inmuebles de uso turístico (PDF firmado)',
    url: DECRETO_20352,
    shownAt: SEASONAL_DECREE_SIGNED_AT,
  }),
  Object.freeze({
    id: 'impo-19253-37',
    label: 'IMPO — Ley 19.253, art. 37: las sanciones a las que remite el decreto',
    url: IMPO_19253_ART_37,
  }),
  Object.freeze({
    id: 'mintur-tramite',
    label:
      'gub.uy — Inscripción Prestador Turístico, categoría Alojamientos: requisitos, costo y vigencia',
    url: MINTUR_TRAMITE,
    shownAt: '2026-03-02',
  }),
])

export interface SeasonalRule {
  readonly id: string
  readonly label: string
  readonly detail: string
  /** El id de la fuente que sostiene la regla. */
  readonly sourceId: string
}

/**
 * Las reglas del CONTRATO, que son las que le importan a las dos partes de un alquiler de verano.
 *
 * Todas salen del Decreto-Ley 14.219 y ninguna se parafrasea de segunda mano: el literal A del
 * art. 28 tiene hoy la redacción que le dio el art. 5 de la Ley 20.352, y así está anotado en la
 * propia ficha de IMPO.
 */
export const SEASONAL_RULES: readonly SeasonalRule[] = Object.freeze([
  Object.freeze({
    id: 'plazo',
    label: `El plazo no puede pasar de ${SEASONAL_MAX_DAYS} días`,
    detail:
      'Es la definición, no un consejo: el art. 28, lit. A considera contrato por temporada «el arrendamiento de inmuebles en las zonas turísticas, cuyo plazo de vigencia no sea superior a 120 (ciento veinte) días». Un contrato más largo no es de temporada, se llame como se llame.',
    sourceId: 'impo-28',
  }),
  Object.freeze({
    id: 'zona',
    label: 'Tiene que ser en zona turística',
    detail:
      'La condición es doble: el plazo y el lugar. El texto vigente habla de «zonas turísticas», sin enumerarlas; la redacción anterior del mismo literal remitía a las zonas balnearias que delimitaran los Gobiernos Departamentales fuera de Montevideo.',
    sourceId: 'impo-28',
  }),
  Object.freeze({
    id: 'fuera',
    label: 'Queda fuera de la Ley de Arrendamientos, con dos excepciones',
    detail:
      'El encabezado del art. 28 dice que estas situaciones «no estarán comprendidas en las normas de esta ley, con excepción de las contenidas en el Capítulo VII y Sección I del Capítulo VIII». O sea que el plazo mínimo de dos años, el reajuste anual y el resto del régimen protector del inquilino de vivienda no se aplican.',
    sourceId: 'impo-28',
  }),
  Object.freeze({
    id: 'desalojo',
    label: `El desalojo es de ${SEASONAL_EVICTION_DAYS} días`,
    detail:
      'Lo dice el mismo literal, en una sola línea: «En estos casos el plazo de desalojo será de quince días». En un alquiler de vivienda permanente ese plazo se mide en meses o en años según el caso.',
    sourceId: 'impo-28',
  }),
  Object.freeze({
    id: 'retencion',
    label: 'Quedarse de más tiene consecuencia escrita',
    detail:
      'El inquilino que retenga la finca «por más tiempo del acordado en el contrato será responsable de los daños y perjuicios que esa retención indebida irrogue al arrendador». No hay que pactarlo: ya está en la ley.',
    sourceId: 'impo-28',
  }),
  Object.freeze({
    id: 'uso-ilegitimo',
    label: 'Y usar el contrato de temporada para otra cosa también',
    detail:
      'La sanción de ese abuso apunta al ARRENDADOR, no al inquilino: comprobada la «utilización ilegítima del contrato de arrendamiento por temporada», el arrendador «será condenado, preceptivamente, en los tributos y costos y en los daños y perjuicios causados al arrendatario».',
    sourceId: 'impo-28',
  }),
  Object.freeze({
    id: 'moneda',
    label: 'Con turistas extranjeros se puede pactar en moneda extranjera',
    detail:
      'La regla general del art. 76 prohíbe fijar el precio del arrendamiento en moneda extranjera, y su literal E trae la excepción: «Esta disposición no rige para los arrendamientos por temporada celebrados con turistas extranjeros».',
    sourceId: 'impo-76',
  }),
])

export interface SeasonalDuty {
  readonly id: string
  readonly label: string
  readonly detail: string
  /** El artículo de la Ley 20.352 del que sale la obligación. */
  readonly article: string
}

/**
 * Lo que la Ley 20.352 le pide a quien OFRECE el inmueble como alojamiento turístico, que es otra
 * cosa que alquilar por temporada: la ley alcanza al «hospedaje transitorio, en condiciones de
 * inmediata ocupación en el que se ofrezcan uno o más servicios en forma onerosa».
 */
export const SEASONAL_DUTIES: readonly SeasonalDuty[] = Object.freeze([
  Object.freeze({
    id: 'declaracion',
    label: 'Inscribirse en el registro del Ministerio de Turismo antes de operar',
    detail: `La presenta el propietario, administrador o explotador del inmueble, bajo declaración jurada. El decreto del ${formatSpanishDate(SEASONAL_DECREE_SIGNED_AT)} precisa que va en los formularios del Registro de Prestadores de Servicios Turísticos, con certificación notarial, y que la inscripción vale ${SEASONAL_REGISTRATION_YEARS} años.`,
    article: 'art. 3',
  }),
  Object.freeze({
    id: 'numero',
    label: 'Poner el número de inscripción en toda oferta',
    detail:
      'El número que otorga el Registro «deberá incluirse en toda oferta», física o electrónica. El decreto agrega que va «en forma visible» también en las plataformas digitales, y que omitirlo ya es un incumplimiento.',
    article: 'art. 3',
  }),
  Object.freeze({
    id: 'controles',
    label: 'Someterse a los controles e inspecciones del Ministerio de Turismo',
    detail:
      'Con el alcance de la Ley 19.253, la ley marco de turismo, y de sus decretos reglamentarios.',
    article: 'art. 4',
  }),
  Object.freeze({
    id: 'informe',
    label: 'Informar cuántos turistas se alojaron y cuántos días',
    detail:
      'Al Ministerio de Turismo, anualmente o cuando se lo requiera, junto con cualquier otra información que fije la reglamentación.',
    article: 'art. 4',
  }),
  Object.freeze({
    id: 'interior',
    label: 'Informar al Ministerio del Interior quiénes son los huéspedes',
    detail: `Nombre, documento y país de procedencia, con copia de los documentos, y conservados por ${SEASONAL_GUEST_DATA_YEARS} años. El decreto fija el plazo: dentro de las ${SEASONAL_GUEST_REPORT_HOURS} horas de la llegada, en el Registro Informático de Huéspedes y Pasajeros. El turista tiene que dar consentimiento informado previo para el uso de esos datos.`,
    article: 'art. 4',
  }),
])

/** Un servicio que el decreto cuenta (o no cuenta) para decidir si el inmueble es de uso turístico. */
export interface SeasonalService {
  readonly id: string
  readonly label: string
}

/**
 * Lo que convierte una casa alquilada en «inmueble de uso turístico» (decreto, art. 3, lit. a y c):
 * se cobra Y se presta al menos uno de estos servicios.
 */
export const SEASONAL_SERVICES_IN: readonly SeasonalService[] = Object.freeze([
  Object.freeze({ id: 'limpieza', label: 'Limpieza durante la estadía' }),
  Object.freeze({ id: 'atencion', label: 'Atención al turista: recepción, información' }),
  Object.freeze({ id: 'gastronomia', label: 'Servicios gastronómicos' }),
  Object.freeze({ id: 'entretenimiento', label: 'Entretenimientos' }),
  Object.freeze({ id: 'traslados', label: 'Traslados' }),
  Object.freeze({ id: 'ropa', label: 'Suministro de ropa de cama' }),
])

/** Lo que el mismo literal c deja expresamente afuera: hacer sólo esto no alcanza. */
export const SEASONAL_SERVICES_OUT: readonly SeasonalService[] = Object.freeze([
  Object.freeze({ id: 'limpieza-previa', label: 'La limpieza antes y después de la estadía' }),
  Object.freeze({
    id: 'llaves',
    label: 'La entrega de llaves o cualquier otro mecanismo de acceso',
  }),
])

export interface SeasonalStep {
  readonly title: string
  readonly text: string
}

/** El trámite y lo que viene después, en el orden en que lo vive el operador (decreto, arts. 4 a 8 y 12). */
export const SEASONAL_DECREE_STEPS: readonly SeasonalStep[] = Object.freeze([
  Object.freeze({
    title: 'Fijate si estás comprendido',
    text: 'Si cobrás por el hospedaje y das al menos uno de los servicios de la lista de arriba, sí. Si sólo limpiás antes y después y entregás la llave, el decreto dice que eso no cuenta como servicio adicional.',
  }),
  Object.freeze({
    title: 'Juntá la documentación',
    text: 'Nombre y RUT o cédula; domicilio del inmueble con su padrón y la titularidad acreditada; un domicilio constituido y uno electrónico, donde te van a llegar las notificaciones; tu vínculo con el inmueble (dueño, administrador, inquilino) con fecha de inicio y plazo; los servicios que das y las condiciones de accesibilidad, y fotos de la fachada y del interior. Si es una empresa, también su vigencia y sus representantes.',
  }),
  Object.freeze({
    title: 'Si es un apartamento, mirá el reglamento del edificio',
    text: 'En propiedad horizontal el Ministerio puede pedirte en cualquier momento que acredites que el uso turístico es compatible con el reglamento de copropiedad y, si hay duda o conflicto, una autorización expresa de la asamblea, como condición para inscribirte o renovar.',
  }),
  Object.freeze({
    title: 'Presentalo en los formularios del Registro',
    text: 'Bajo declaración jurada y con certificación notarial, en el Registro de Prestadores de Servicios Turísticos del Ministerio de Turismo. Verificada la documentación, te dan un número de registro único.',
  }),
  Object.freeze({
    title: 'Poné el número en cada aviso',
    text: 'Visible y claro, en toda publicidad digital o física, incluidas las plataformas. Y dejá a mano de los huéspedes las normas de convivencia del edificio y la constancia del registro.',
  }),
  Object.freeze({
    title: 'Con cada huésped, y una vez por año',
    text: `Cargalo en el registro de huéspedes del Ministerio del Interior dentro de las ${SEASONAL_GUEST_REPORT_HOURS} horas, con copia de su documento, y guardá esos datos ${SEASONAL_GUEST_DATA_YEARS} años. Al Ministerio de Turismo le informás cada año, o cuando te lo pida, cuántos turistas alojaste y cuántos días.`,
  }),
  Object.freeze({
    title: 'Si algo cambia, avisá',
    text: `Un dato de la inscripción que cambia se comunica en 10 días; si dejás de alquilar, el cese se acredita en 30. La inscripción dura ${SEASONAL_REGISTRATION_YEARS} años y hay que renovarla antes de que venza: si no, quedan suspendidos los derechos que da.`,
  }),
])

export interface SeasonalUnpublished {
  readonly id: string
  readonly label: string
  readonly why: string
}

/**
 * Lo que esta página no publica, con el motivo escrito al lado.
 *
 * La multa salió de esta lista el 20/12/2026: el decreto remite a la Ley 19.253, que sí la fija.
 */
export const SEASONAL_UNPUBLISHED: readonly SeasonalUnpublished[] = Object.freeze([
  Object.freeze({
    id: 'vigencia',
    label: `El día exacto en que vencen los ${SEASONAL_TRANSITION_DAYS} días`,
    why: `El art. 16 dice que el decreto rige desde que se publique en el Diario Oficial, y el art. 12 cuenta los ${SEASONAL_TRANSITION_DAYS} días corridos desde esa fecha. El Poder Ejecutivo lo firmó el ${formatSpanishDate(SEASONAL_DECREE_SIGNED_AT)} y Presidencia publicó el texto firmado en su sitio, pero al ${formatSpanishDate(SEASONAL_VERIFIED_AT)} no figuraba todavía en la base de IMPO, así que no hay un día de arranque que se pueda afirmar.`,
  }),
  Object.freeze({
    id: 'costo',
    label: 'Cuánto sale el trámite',
    why: 'El decreto pide certificación notarial, y los honorarios del escribano no tienen una tarifa oficial única. Los formularios los emite el Registro, y el trámite de inscripción de alojamientos del Ministerio, actualizado el 2 de marzo de 2026, todavía no tiene una categoría de vivienda turística.',
  }),
  Object.freeze({
    id: 'zonas',
    label: 'Qué lugares son «zona turística»',
    why: 'El texto vigente del art. 28, lit. A no enumera ninguna. Una lista armada por nosotros sería una invención con apariencia de dato, y es justo la parte de la que depende si tu contrato entra o no en el régimen.',
  }),
  Object.freeze({
    id: 'irpf',
    label: 'La tasa exacta de IRPF del arrendamiento',
    why: 'No porque no exista, sino porque no es de esta página: el tratamiento cambia según el destino, la duración y los servicios que se presten. La guía de alquiler temporario y la de IRPF lo tratan con sus propias fuentes.',
  }),
])

/** El tope de la multa escrito como lo dice la ley (`50.000 unidades indexadas`). */
export const SEASONAL_MAX_FINE_TEXT = `${SEASONAL_MAX_FINE_UI.toLocaleString('es-UY')} unidades indexadas`

export interface SeasonalFaq {
  readonly question: string
  readonly answer: string
}

export const SEASONAL_FAQ: readonly SeasonalFaq[] = Object.freeze([
  Object.freeze({
    question: '¿Qué es un contrato de alquiler por temporada en Uruguay?',
    answer:
      'El art. 28, lit. A del Decreto-Ley 14.219 —con la redacción que le dio el art. 5 de la Ley 20.352— considera contrato por temporada el arrendamiento de inmuebles en las zonas turísticas cuyo plazo de vigencia no sea superior a 120 días. Esos contratos quedan fuera de las normas de la Ley de Arrendamientos, salvo las del Capítulo VII y la Sección I del Capítulo VIII.',
  }),
  Object.freeze({
    question: '¿Cuánto es el plazo de desalojo en un alquiler de temporada?',
    answer:
      'Quince días. El mismo literal A lo dice en una línea: «En estos casos el plazo de desalojo será de quince días».',
  }),
  Object.freeze({
    question: '¿Qué pasa si el inquilino se queda más de lo pactado?',
    answer:
      'La ley lo resuelve sin que haya que pactarlo: el inquilino que retenga la finca arrendada por temporada por más tiempo del acordado en el contrato es responsable de los daños y perjuicios que esa retención indebida le cause al arrendador.',
  }),
  Object.freeze({
    question: '¿Se puede pactar el alquiler de temporada en dólares?',
    answer:
      'El art. 76 del Decreto-Ley 14.219 prohíbe en general fijar el precio del arrendamiento en moneda extranjera, y su literal E exceptúa expresamente a los arrendamientos por temporada celebrados con turistas extranjeros.',
  }),
  Object.freeze({
    question: '¿Hay que registrarse para alquilar por Airbnb en Uruguay?',
    answer: `Si además de cobrar das al menos un servicio adicional, sí. El decreto que reglamenta la Ley 20.352, firmado el ${formatSpanishDate(SEASONAL_DECREE_SIGNED_AT)}, llama inmueble de uso turístico al que se ofrece por dinero para un hospedaje de hasta 120 días con al menos un servicio adicional: limpieza durante la estadía, recepción o información al turista, gastronomía, entretenimientos, traslados o ropa de cama. Quien ya alquila tiene ${SEASONAL_TRANSITION_DAYS} días corridos desde que el decreto se publique en el Diario Oficial para inscribirse sin sanción.`,
  }),
  Object.freeze({
    question: '¿Si sólo entrego las llaves y limpio al final, tengo que registrarme?',
    answer:
      'Según el decreto, no por eso: su art. 3, lit. c dice que la limpieza previa y posterior a la estadía y la mera entrega de llaves, o cualquier otro mecanismo de acceso, no son servicios adicionales. Lo que te hace entrar es dar alguno de los otros, por ejemplo dejar sábanas y toallas o limpiar mientras el huésped está.',
  }),
  Object.freeze({
    question: '¿Cuál es la multa por alquilar sin registro?',
    answer: `El art. 11 del decreto remite a las sanciones de la Ley 19.253, cuyo art. 37 prevé advertencia, amonestación y una multa de hasta ${SEASONAL_MAX_FINE_TEXT}, que puede llegar al doble si hay reincidencia; la clausura y la prohibición de operar sólo las puede dictar un juez. El decreto pide aplicarlas con proporcionalidad, razonabilidad y gradualidad, y durante los ${SEASONAL_TRANSITION_DAYS} días de adecuación no se sanciona la falta de registro.`,
  }),
  Object.freeze({
    question: '¿El decreto crea un impuesto nuevo para el alquiler turístico?',
    answer:
      'No. Sus 17 artículos tratan del registro, de las obligaciones del operador y de los controles; ninguno crea un tributo. Lo que se paga por alquilar —el IRPF o el IRAE sobre lo que cobrás— ya existía antes y sigue igual.',
  }),
  Object.freeze({
    question: '¿Cuánto sale inscribirse como prestador turístico?',
    answer: `El trámite general «Inscripción Prestador Turístico» del Ministerio de Turismo dice «No tiene costo» y da una vigencia de 5 años, pero todavía no tiene una categoría de vivienda turística. Para los inmuebles de uso turístico el decreto pide certificación notarial —lo que cobre el escribano corre por tu cuenta— y fija una vigencia de ${SEASONAL_REGISTRATION_YEARS} años.`,
  }),
])
