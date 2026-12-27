// Contenido de `/multa-por-alcohol-al-volante-uruguay`.
//
// Módulo PURO (sin runtime de Vue/Nuxt) para que vitest lo ejecute en Node y la página sólo lo
// renderice. Cada cifra sale de una norma leída el día de `DRUNK_DRIVING_VERIFIED_AT` y cita su
// fuente por índice de `DRUNK_DRIVING_SOURCES`.
//
// Lo que la página agrega a lo que ya se publica: la suspensión no es «de seis meses a un año» a
// secas, la gradúa la tabla del art. 4 del Decreto 303/023 por concentración; la multa no admite
// el descuento por pronto pago ni la rebaja departamental; y desde el Decreto 18/026 la libreta no
// vuelve hasta pagar la multa entera, aunque se haya financiado.

import type { ContentPageMeta, PageLink } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

export const DRUNK_DRIVING_SOURCES: readonly PageSource[] = Object.freeze([
  {
    label:
      'Ley 18.191, artículo 45 (redacción de la Ley 19.360): el límite de 0,0 gramos por litro',
    url: 'https://www.impo.com.uy/bases/leyes/18191-2007/45',
    publisher: 'IMPO — Centro de Información Oficial',
  },
  {
    label: 'Ley 18.191, artículo 46: retención, suspensión y negativa al examen',
    url: 'https://www.impo.com.uy/bases/leyes/18191-2007/46',
    publisher: 'IMPO — Centro de Información Oficial',
  },
  {
    label:
      'Decreto 303/023, valores unificados de las infracciones de tránsito: la tabla de suspensión (art. 4) y las reglas de pago (arts. 3, 5, 6 y 7)',
    url: 'https://www.impo.com.uy/bases/decretos/303-2023',
    publisher: 'IMPO — Centro de Información Oficial',
  },
  {
    label: 'Decreto 18/026: la libreta no se devuelve hasta pagar la multa del código 4.2.1',
    url: 'https://www.impo.com.uy/bases/decretos/18-2026',
    publisher: 'IMPO — Centro de Información Oficial',
  },
  {
    label:
      'Circular DAV 34/2023: el Sucive aplica las multas unificadas de la Resolución 68/022 (código 4.2.1, UR 15)',
    url: 'https://www.gub.uy/congreso-intendentes/sites/congreso-intendentes/files/2023-02/CIRCULAR%20DAV%2034-2023%20Sucive%20aplica%20multas%20unif.%20Res.%2068-22%20%2813.1.2023%29.pdf',
    publisher: 'Congreso de Intendentes',
  },
  {
    label: 'Decreto 285/016: el derecho al examen de sangre después de una espirometría positiva',
    url: 'https://www.impo.com.uy/bases/decretos/285-2016',
    publisher: 'IMPO — Centro de Información Oficial',
  },
  {
    label: 'Devolución de permisos suspendidos por espirometría o THC — Canelones',
    url: 'https://www.gub.uy/tramites/devolucion-permisos-suspendidos-espirometria-thc-canelones',
    publisher: 'gub.uy — trámites del Estado',
  },
  {
    label: 'Ley 18.191, artículo 48: el examen obligatorio después de un siniestro con víctimas',
    url: 'https://www.impo.com.uy/bases/leyes/18191-2007/48',
    publisher: 'IMPO — Centro de Información Oficial',
  },
  {
    label:
      'Decreto 295/026: nueva redacción del art. 7 del Decreto 303/023, rebaja del 50\u00A0% pagando al contado',
    url: 'https://www.impo.com.uy/bases/decretos/295-2026',
    publisher: 'IMPO — Centro de Información Oficial',
  },
])

/** Día en que se leyeron todas las fuentes de este archivo. */
export const DRUNK_DRIVING_VERIFIED_AT = '2026-12-21'

/** El límite de alcohol en sangre o su equivalente en espirometría, en gramos por litro. */
export const DRUNK_DRIVING_LIMIT_GL = 0

/** La multa del código 4.2.1 (conducir con alcohol o negarse al examen), en UR. */
export const DRUNK_DRIVING_FINE_UR = 15

/** El techo que la ley admite para la multa por negarse al examen, en UR. */
export const DRUNK_DRIVING_REFUSAL_MAX_UR = 100

/** Desde cuándo el Sucive aplica los valores unificados. */
export const DRUNK_DRIVING_UNIFIED_SINCE = '2023-03-01'

/** Meses de suspensión de la segunda reincidencia, según la tabla del art. 4. */
export const DRUNK_DRIVING_SECOND_REPEAT_MONTHS = 60

/** Plazo para sacarse sangre después de la espirometría, en horas (Decreto 285/016, art. 2). */
export const BLOOD_TEST_WINDOW_HOURS = 2

/** Un tramo de la tabla de suspensión del art. 4 del Decreto 303/023. */
export interface SuspensionBand {
  id: string
  /** Cómo lo escribe la tabla. */
  label: string
  /** Piso exclusivo del tramo, en g/l. `null` = negarse al examen. */
  aboveGl: number | null
  /** Techo inclusivo del tramo, en g/l. `null` = sin techo. */
  upToGl: number | null
  /** Meses de suspensión la primera vez. */
  firstMonths: number
  /** Meses de suspensión en la reincidencia. */
  repeatMonths: number
}

export const SUSPENSION_BANDS: readonly SuspensionBand[] = Object.freeze([
  {
    id: 'hasta-0-6',
    label: 'Más de 0 y hasta 0,6 g/l',
    aboveGl: 0,
    upToGl: 0.6,
    firstMonths: 6,
    repeatMonths: 18,
  },
  {
    id: 'hasta-1',
    label: 'Más de 0,6 y hasta 1 g/l',
    aboveGl: 0.6,
    upToGl: 1,
    firstMonths: 8,
    repeatMonths: 20,
  },
  {
    id: 'hasta-1-9',
    label: 'Más de 1 y hasta 1,9 g/l',
    aboveGl: 1,
    upToGl: 1.9,
    firstMonths: 10,
    repeatMonths: 22,
  },
  {
    id: 'mas-de-1-9',
    label: 'Más de 1,9 g/l, o negarse al examen',
    aboveGl: 1.9,
    upToGl: null,
    firstMonths: 12,
    repeatMonths: 24,
  },
])

/**
 * El tramo que corresponde a un resultado de espirometría, en g/l.
 *
 * @returns el tramo, o `null` si el resultado no es positivo (0 o menos) o no es un número.
 */
export function suspensionBandFor(gl: number): SuspensionBand | null {
  if (!Number.isFinite(gl) || gl <= DRUNK_DRIVING_LIMIT_GL) return null
  return (
    SUSPENSION_BANDS.find(
      b => b.aboveGl !== null && gl > b.aboveGl && (b.upToGl === null || gl <= b.upToGl)
    ) ?? null
  )
}

/** El tramo de negarse al examen: el último de la tabla. */
export const REFUSAL_BAND: SuspensionBand = SUSPENSION_BANDS[SUSPENSION_BANDS.length - 1]!

/**
 * Pasa un importe en UR a pesos con el valor de la unidad del día.
 *
 * @returns el importe en pesos, o `null` si el valor de la UR no sirve: la página muestra entonces
 *   sólo las UR en vez de inventar un importe.
 */
export function finePesos(ur: number, urValue: number | null | undefined): number | null {
  if (typeof urValue !== 'number' || !Number.isFinite(urValue) || urValue <= 0) return null
  if (!Number.isFinite(ur) || ur <= 0) return null
  return ur * urValue
}

/** Una regla del régimen, con la cita textual que la sostiene. */
export interface DrunkDrivingRule {
  id: string
  headline: string
  detail: string
  quote: string
  article: string
  sourceIndex: number
}

export const DRUNK_DRIVING_RULES: readonly DrunkDrivingRule[] = Object.freeze([
  {
    id: 'cero',
    headline: 'El límite es cero, para todos y en cualquier vehículo',
    detail:
      'No hay un margen para el conductor particular y otro para el profesional: desde la Ley 19.360, cualquier concentración por encima de 0,0 es infracción, y la ley habla de vehículos de cualquier tipo o categoría.',
    quote:
      'cuando la concentración de alcohol en sangre o su equivalente en términos de espirometría sea superior a 0,0 gramos por litro.',
    article: 'Ley 18.191, artículo 45',
    sourceIndex: 0,
  },
  {
    id: 'retencion',
    headline: 'Si da positivo, la libreta se queda en el control',
    detail:
      'La retención es en el momento. Después viene la suspensión, que la ley fija entre seis meses y un año la primera vez, hasta dos años si reincidís, y con una nueva reincidencia permite cancelar la libreta.',
    quote: 'se le retendrá la licencia de conducir',
    article: 'Ley 18.191, artículo 46',
    sourceIndex: 1,
  },
  {
    id: 'negativa',
    headline: 'Negarse no te salva: se presume que diste positivo',
    detail:
      'Quien se niega al examen pierde la libreta igual, y la tabla del decreto lo pone en el tramo más alto: 12 meses la primera vez y 24 si reincidís. La ley admite además una multa de hasta 100 UR.',
    quote: 'La negativa constituirá presunción de culpabilidad.',
    article: 'Ley 18.191, artículo 46',
    sourceIndex: 1,
  },
  {
    id: 'pago',
    headline: 'La libreta no vuelve hasta pagar la multa entera',
    detail:
      'Cumplir los meses de suspensión no alcanza. Desde enero de 2026 el decreto lo dice para la multa de alcohol en particular: si la financiaste, tenés que terminar el convenio antes de volver a manejar.',
    quote:
      'En ningún caso se habilitará o emitirá un nuevo permiso de conducir hasta que se verifique el pago total de la multa mencionada en este artículo.',
    article: 'Decreto 303/023, artículo 5 (redacción del Decreto 18/026)',
    sourceIndex: 3,
  },
  {
    id: 'sin-descuento',
    headline: 'Sin descuento por pagar rápido ni rebaja de tu intendencia',
    detail:
      'Las demás multas tienen una rebaja del 50\u00A0% si se pagan al contado antes del vencimiento de la primera cuota de patente del año siguiente, y cada intendencia puede subir o bajar sus valores un 50\u00A0%. La de alcohol, código 4.2.1, está afuera de las dos cosas: vale lo mismo en todo el país.',
    quote: 'Conducir bajo efectos de alcohol o rehusarse al examen',
    article: 'Decreto 303/023, artículos 3, 4 y 7 (el 7, en la redacción del Decreto 295/026)',
    sourceIndex: 8,
  },
  {
    id: 'siniestro',
    headline: 'Después de un siniestro con heridos, el examen es obligatorio',
    detail:
      'Si hay lesionados o fallecidos, conductores y peatones involucrados tienen que ser examinados, con autorización del médico que interviene. Y si hubo lesiones graves o fallecidos, la multa tampoco se puede financiar (Decreto 303/023, artículo 6).',
    quote: 'previa autorización del médico interviniente',
    article: 'Ley 18.191, artículo 48',
    sourceIndex: 7,
  },
])

/** Un paso del examen de sangre que confirma o corrige la espirometría. */
export interface BloodTestStep {
  id: string
  text: string
}

export const BLOOD_TEST_STEPS: readonly BloodTestStep[] = Object.freeze([
  {
    id: 'plazo',
    text: 'Tenés dos horas desde la espirometría para que te saquen sangre, y tenés que llegar al prestador al menos media hora antes de que venzan.',
  },
  {
    id: 'donde',
    text: 'Sólo lo hace un prestador integral del Sistema Nacional Integrado de Salud: el tuyo, o uno más cercano a precio libre. Los prestadores parciales están excluidos.',
  },
  {
    id: 'acta',
    text: 'Llevá la copia del acta de control que te dio el inspector después de la espirometría.',
  },
  {
    id: 'costo',
    text: 'En tu prestador pagás un copago que el decreto fijó en 2016 en hasta $ 1.600 como valor base, sin timbre ni impuesto, y que el Poder Ejecutivo actualiza: el importe de hoy lo dice tu prestador.',
  },
])

export const DRUNK_DRIVING_FAQS: readonly FaqItem[] = Object.freeze([
  {
    id: 'multa-alcohol-cuanto',
    question: '¿Cuánto es la multa por manejar con alcohol en Uruguay?',
    answer:
      '15 UR. Además de la multa, la libreta queda suspendida.\n' +
      'Es el valor unificado del código 4.2.1 («conducir bajo efectos de alcohol o rehusarse al examen»), que el Sucive aplica en todo el país desde el 1.º de marzo de 2023 y que aprobó el Decreto 303/023.\n' +
      'La multa no admite dos rebajas:\n' +
      '- Por pago contado: la del 50\u00A0% por pagar al contado antes de la primera cuota de patente del año siguiente.\n' +
      '- De la intendencia: la que cada intendencia puede hacer en otras multas.',
  },
  {
    id: 'alcohol-limite',
    question: '¿Cuánto alcohol puedo tener para manejar?',
    answer:
      'Nada. Desde la Ley 19.360 el límite es 0,0 gramos por litro en sangre o su equivalente en espirometría, para todos los conductores y cualquier vehículo. La tabla de suspensión empieza en «más de 0»: cualquier resultado positivo cuenta.',
  },
  {
    id: 'alcohol-suspension',
    question: '¿Cuánto tiempo me sacan la libreta?',
    answer:
      'Depende de cuánto marcó la espirometría. La primera vez: 6 meses hasta 0,6 g/l, 8 meses hasta 1, 10 meses hasta 1,9 y 12 meses por encima de eso. Si reincidís: 18, 20, 22 y 24 meses. En la segunda reincidencia la tabla fija 60 meses, y la ley permite cancelar la libreta después. En todos los casos el plazo se estira hasta que pagues la multa entera.',
  },
  {
    id: 'alcohol-negarse',
    question: '¿Qué pasa si me niego a la espirometría?',
    answer:
      'Te retienen la libreta igual y la negativa se presume culpabilidad. El decreto pone la negativa en el tramo más alto de la tabla: 12 meses de suspensión la primera vez y 24 si reincidís. La ley admite una multa de hasta 100 UR por negarse; el valor unificado del código 4.2.1, que incluye rehusarse al examen, es 15 UR.',
  },
  {
    id: 'alcohol-analisis-sangre',
    question: '¿Puedo pedir un análisis de sangre si no estoy de acuerdo?',
    answer:
      'Sí. El Decreto 285/016 te da derecho a un examen de alcoholemia en sangre para confirmar o corregir la espirometría. La extracción tiene que hacerse dentro de las dos horas, en un prestador integral del sistema de salud, y tenés que llegar al menos media hora antes del vencimiento con la copia del acta de control.',
  },
  {
    id: 'alcohol-cuotas',
    question: '¿Puedo pagar la multa en cuotas?',
    answer:
      'Sí, por el Sucive, salvo que la multa venga de un siniestro con lesiones graves o fallecidos. Pero la financiación no te devuelve la libreta antes: desde el Decreto 18/026 la suspensión se extiende hasta que el convenio esté cancelado del todo.',
  },
  {
    id: 'alcohol-recuperar-libreta',
    question: '¿Cómo recupero la libreta?',
    answer:
      'Cuando se cumplió el plazo de suspensión y pagaste la multa, se pide en la intendencia con el recibo de pago. En Canelones, por ejemplo, el trámite no tiene costo, exige no tener otras multas impagas y se agenda por correo; si la libreta estuvo retenida más de dos años y venció, hay que rendir de nuevo los exámenes psicofísico, teórico y práctico.',
  },
])

export const DRUNK_DRIVING_RELATED: readonly PageLink[] = Object.freeze([
  { to: '/indicadores/unidad-reajustable', label: 'Cuánto vale hoy la Unidad Reajustable' },
  { to: '/libreta-de-conducir-uruguay', label: 'Libreta de conducir: cuánto sale sacarla' },
  { to: '/multas-de-transito-y-patente-uruguay', label: 'Multas de tránsito y patente' },
  { to: '/seguro-obligatorio-de-auto-uruguay', label: 'Seguro obligatorio de auto (SOA)' },
])

export const DRUNK_DRIVING_PAGE: ContentPageMeta = {
  path: '/multa-por-alcohol-al-volante-uruguay',
  title: 'Manejar con alcohol: 15 UR y sin libreta',
  description:
    'Límite 0,0 g/l para todos. Multa de 15 UR y de 6 a 12 meses sin libreta la primera vez, según lo que marque. La libreta no vuelve hasta pagar la multa.',
  h1: 'Multa por manejar con alcohol en Uruguay',
  eyebrow: 'TRÁNSITO',
  icon: 'mdi-glass-mug-variant-off',
  verifiedAt: DRUNK_DRIVING_VERIFIED_AT,
  card: { tag: 'TRÁNSITO' },
  sources: DRUNK_DRIVING_SOURCES,
  sourcesNote:
    'Esta página es informativa: la multa y la suspensión las resuelve la autoridad que hizo el control.',
  faqs: DRUNK_DRIVING_FAQS,
  related: DRUNK_DRIVING_RELATED,
}
