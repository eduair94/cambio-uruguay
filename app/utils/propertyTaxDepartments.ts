// app/utils/propertyTaxDepartments.ts
// Una página por departamento de la contribución inmobiliaria: `/contribucion-inmobiliaria-uruguay/<departamento>`.
//
// POR QUÉ. La contribución urbana y suburbana la fija cada intendencia (Constitución, art. 297,
// num. 1.º), así que la pregunta llega con el departamento adentro: «contribución inmobiliaria
// canelones», «pagar contribución montevideo». La página nacional explica por qué no hay una sola
// tasa y publica la escala de Montevideo; no puede contestar, para cada departamento, cuándo vence,
// qué descuento hay y dónde se paga. Eso es lo que hace cada ficha de este catálogo.
//
// QUÉ DEPARTAMENTOS, Y POR QUÉ NO LOS DIECINUEVE. Entra un departamento sólo si su intendencia
// publica en su propio sitio lo que la ficha promete (calendario, bonificaciones con su porcentaje,
// dónde se paga) y eso se pudo leer ahí:
//
//   - Montevideo y Canelones (2026-12-20) y Colonia (2026-12-27): entran. Colonia publica el
//     calendario en la ficha del trámite y las reglas en su Texto Ordenado (TOTIC).
//   - Maldonado (2026-12-28): entra. Estaba afuera porque su portal sólo tenía las fechas de 2026;
//     las resoluciones 12486/2026 y 12487/2026 fijan el calendario, los descuentos y los mínimos de
//     2027. El portal tributario todavía muestra el texto de 2026: manda la resolución.
//
// LA REGLA DE CADA DATO. Todo lo de acá se leyó el día `verifiedAt` de cada departamento en el sitio
// de la intendencia (o en su normativa) y lleva el `source` de donde salió. Lo que la intendencia no publica no se completa:
// va a `notPublished`, con la fecha en que se miró. En particular:
//
//   - Montevideo publica los MESES de las tres cuotas (marzo, julio y noviembre) y no el día; el
//     día lo trae la factura. Tampoco publicó todavía el cálculo del ejercicio 2027.
//   - Canelones publica el calendario 2026 día por día, pero el de 2027 todavía no está en su
//     sitio, y no publica la tabla de franjas y alícuotas vigente. La prensa ya informó fechas y un
//     sorteo para 2027: no entran hasta que estén en imcanelones.gub.uy.
//
// PURE module (sin runtime de Vue/Nuxt, imports relativos): lo leen la página, la guarda de la ruta
// y el sitemap.

import {
  CI_ADICIONALES,
  CI_CANALES_DE_PAGO,
  CI_ESCALA_2026,
  CI_MEDIOS,
  CI_TASA_ESPECIAL_TOPE,
  CI_TASA_GENERAL,
  type TramoCi,
} from './propertyTax'
import type { SourceDiscrepancy } from './sourceDiscrepancy'

/** La página nacional de la que cuelga la familia. */
export const CI_HUB_PATH = '/contribucion-inmobiliaria-uruguay'
export const CI_HUB_LABEL = 'Contribución inmobiliaria'

/** Día en que se leyeron las fuentes de Montevideo y Canelones. */
const VERIFIED_AT_MVD_CAN = '2026-12-20'
/** Día en que se leyeron las de Colonia. */
const VERIFIED_AT_COLONIA = '2026-12-27'
/** Día en que se leyeron las de Maldonado. */
const VERIFIED_AT_MALDONADO = '2026-12-28'

export interface CiDeptSource {
  readonly id: string
  readonly label: string
  readonly url: string
  /** Día en que se leyó en esa página lo que el catálogo le atribuye. */
  readonly verifiedAt: string
}

/** Las fuentes de un departamento, todas leídas el mismo día. */
function sourcesReadOn(
  verifiedAt: string,
  list: readonly Omit<CiDeptSource, 'verifiedAt'>[]
): readonly CiDeptSource[] {
  return Object.freeze(list.map(source => ({ ...source, verifiedAt })))
}

/** Un dato con la fuente de donde salió. */
export interface CiDeptFact {
  readonly text: string
  /** `id` de una entrada de `sources` del mismo departamento. */
  readonly source: string
}

/** Una fila del calendario: qué vence y cuándo. */
export interface CiDeptDue {
  readonly label: string
  readonly when: string
  readonly source: string
}

export interface CiDeptCalendar {
  /** El ejercicio del calendario, o la modalidad cuando la intendencia no publica días. */
  readonly title: string
  readonly rows: readonly CiDeptDue[]
  readonly notes: readonly CiDeptFact[]
}

export interface CiDeptBonus {
  readonly name: string
  /** Proporción (0.15 = 15 %). `null` cuando el beneficio no es un porcentaje del impuesto. */
  readonly rate: number | null
  /** Cómo lo dice la intendencia, sin adornos. */
  readonly condition: string
  readonly source: string
}

/** Un tributo de la factura y lo mínimo que se paga por él en el año. */
export interface CiDeptMinimum {
  readonly name: string
  readonly basis: string
  readonly amount: number
  /** `true` si lo paga todo padrón urbano o suburbano, no sólo algunos. */
  readonly always: boolean
}

/** Un enlace oficial: pagar, consultar la deuda, bajar la factura. */
export interface CiDeptLink {
  readonly label: string
  readonly url: string
  readonly detail: string
  readonly source: string
}

export interface CiDeptFaq {
  readonly id: string
  readonly question: string
  readonly answer: string
}

export interface CiDepartamento {
  readonly slug: string
  readonly name: string
  /** Día (AAAA-MM-DD) en que se leyó en las fuentes todo lo de esta ficha. */
  readonly verifiedAt: string
  /** Nombre de la intendencia, como se presenta. */
  readonly authority: string
  readonly title: string
  readonly description: string
  readonly heading: string
  /** El párrafo que abre la página: la respuesta antes que el detalle. */
  readonly lead: string
  /** Cuatro líneas que contestan sin bajar: cálculo, vencimientos, descuento, dónde. */
  readonly summary: readonly { readonly label: string; readonly text: string }[]
  readonly calculation: {
    readonly facts: readonly CiDeptFact[]
    /** La escala oficial, si la intendencia la publica. */
    readonly scale: readonly TramoCi[] | null
    readonly scaleYear: number | null
    readonly scaleSource: string | null
    /** Tope de la tasa especial del primer tramo, si la escala la tiene. */
    readonly specialRateCap: number | null
    /**
     * Un valor imponible para mostrar la liquidación por tramos con `contribucionBase`, la misma
     * cuenta de la página nacional. Sólo sirve con la escala de `CI_ESCALA_2026` (Montevideo).
     */
    readonly workedExample: number | null
    /** La primera y la última alícuota de cada zona, cuando la norma distingue por zona. */
    readonly zones?: {
      readonly rows: readonly {
        readonly zone: string
        readonly from: number
        readonly to: number
      }[]
      readonly source: string
    }
    /** El valor imponible lo fija la intendencia y no es el de la cédula de Catastro. */
    readonly ownValuation?: boolean
    /** Los tributos de la misma factura con el mínimo anual, cuando la intendencia los publica. */
    readonly minimums?: {
      readonly year: number
      readonly rows: readonly CiDeptMinimum[]
      readonly source: string
    }
  }
  readonly calendars: readonly CiDeptCalendar[]
  readonly bonuses: readonly CiDeptBonus[]
  readonly bonusNotes: readonly CiDeptFact[]
  /** Dos documentos de la intendencia que no coinciden sobre un beneficio. */
  readonly bonusDiscrepancy?: SourceDiscrepancy
  readonly payment: readonly CiDeptFact[]
  readonly links: readonly CiDeptLink[]
  /** Multas y recargos por atraso. `null` cuando la intendencia no los publica en una norma vigente. */
  readonly late: readonly CiDeptFact[] | null
  readonly extras: readonly CiDeptFact[]
  /** Lo que se buscó y la intendencia no publica, a la fecha de `verifiedAt`. */
  readonly notPublished: readonly string[]
  readonly faq: readonly CiDeptFaq[]
  readonly sources: readonly CiDeptSource[]
}

/**
 * Descuento total cuando dos bonificaciones se aplican una sobre el saldo de la otra.
 *
 * Canelones lo dice así: primero se calcula la de buen pagador y después la de pago contado sobre
 * lo que queda, por eso 15 % y 10 % no dan 25 % sino 23,5 %.
 */
export function stackedDiscount(rates: readonly number[]): number {
  const remaining = rates.reduce((left, rate) => left * (1 - rate), 1)
  return Math.round((1 - remaining) * 10000) / 10000
}

/** Lo mínimo que suma la factura anual de cualquier padrón: los tributos que pagan todos. */
export function minimumYearlyBill(rows: readonly CiDeptMinimum[]): number {
  return rows.filter(row => row.always).reduce((sum, row) => sum + row.amount, 0)
}

const pct = (rate: number): string =>
  `${(rate * 100).toLocaleString('es-UY', { maximumFractionDigits: 2 })} %`

// ---------------------------------------------------------------------------
// Montevideo
// ---------------------------------------------------------------------------

const MVD_SOURCES = sourcesReadOn(VERIFIED_AT_MVD_CAN, [
  {
    id: 'tramite',
    label:
      'Intendencia de Montevideo — Contribución inmobiliaria (trámite, medios y lugares de pago)',
    url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/contribucion-inmobiliaria',
  },
  {
    id: 'calculo',
    label:
      'Intendencia de Montevideo — Cálculo de Contribución Inmobiliaria urbana y suburbana 2026 (PDF)',
    url: 'https://tramites.montevideo.gub.uy/sites/tramites.montevideo.gub.uy/files/tributos/documentos/2026_Calculo_Contribucio%CC%81n_Inmobiliaria.pdf',
  },
  {
    id: 'cuotas',
    label: 'Intendencia de Montevideo — Elegí cómo pagar la contribución inmobiliaria',
    url: 'https://montevideo.gub.uy/nuevas-opciones-para-pagar-tu-contribucion-inmobiliaria/cambio-en-las-cuotas-de-pago-de-la-contribucion-inmobiliaria',
  },
  {
    id: 'doce-cuotas',
    label:
      'Intendencia de Montevideo — Del 1 de octubre al 15 de diciembre se podrá adherir al pago en 12 cuotas (1/10/2026)',
    url: 'https://montevideo.gub.uy/noticias/del-1-de-octubre-al-15-de-diciembre-se-podra-adherir-al-pago-de-la-contribucion',
  },
  {
    id: 'sorteo',
    label: 'Intendencia de Montevideo — Sorteo de buenos pagadores 2026 (11/12/2026)',
    url: 'https://montevideo.gub.uy/noticias/sorteo-de-buenos-pagadores-2026',
  },
  {
    id: 'mora',
    label: 'TOTID, artículo A.53 — multas y recargos por mora (Decreto 38.513)',
    url: 'https://normativa.montevideo.gub.uy/content/a53',
  },
  {
    id: 'adicionales',
    label: 'TOTID, Sección II — Adicional Contribución Inmobiliaria (saneamiento y pluviales)',
    url: 'https://normativa.montevideo.gub.uy/articulos/89840',
  },
  {
    id: 'tasa-general',
    label: 'TOTID, artículo A.526 — base de cálculo de la Tasa General',
    url: 'https://normativa.montevideo.gub.uy/content/a526',
  },
])

const adicionalesMvd = CI_ADICIONALES.map(a => `${pct(a.proporcion)} de ${a.nombre}`).join(' y ')

const MONTEVIDEO: CiDepartamento = {
  slug: 'montevideo',
  name: 'Montevideo',
  verifiedAt: VERIFIED_AT_MVD_CAN,
  authority: 'Intendencia de Montevideo',
  title: 'Contribución inmobiliaria Montevideo 2027: cuotas y pago',
  description:
    'En Montevideo se paga al contado, en 3 cuotas (marzo, julio y noviembre) o, desde enero de 2027, en 12. Escala de 0,25 % a 1,80 % y dónde pagar.',
  heading: 'Contribución inmobiliaria en Montevideo: cuotas, escala y dónde se paga',
  lead: 'La contribución de Montevideo se paga en una cuota, en tres (marzo, julio y noviembre) o, desde enero de 2027, en doce cuotas mensuales para quien lo eligió antes del 15 de diciembre. Ninguna de las opciones en cuotas tiene recargo. Se calcula por tramos sobre el valor imponible del padrón, y la factura ya no llega en papel: se recibe por WhatsApp o por correo.',
  summary: [
    {
      label: 'Cómo se calcula',
      text: 'Por tramos sobre el valor imponible de Catastro: de 0,25\u00A0% a 1,80\u00A0% en 2026.',
    },
    {
      label: 'Cuándo vence',
      text: 'En tres cuotas: marzo, julio y noviembre. O al contado, o en 12 cuotas desde enero de 2027.',
    },
    {
      label: 'Descuento',
      text: 'No hay porcentaje por pagar al contado; el premio al buen pagador es un sorteo.',
    },
    {
      label: 'Dónde se paga',
      text: 'En línea en «Mi gestión de facturas», desde los bancos, en cobranza descentralizada o por débito.',
    },
  ],
  calculation: {
    facts: [
      {
        text: 'Se cobra en relación al valor real del padrón (tierra y mejoras) que fija la Dirección Nacional de Catastro. En la factura figura como «valor imponible».',
        source: 'tramite',
      },
      {
        text: 'La escala es progresiva: cuando el valor supera un tramo, la alícuota del tramo siguiente se aplica sólo a la diferencia, no al total.',
        source: 'calculo',
      },
      {
        text: `Si el valor imponible es menor a $\u00A0${CI_TASA_ESPECIAL_TOPE.toLocaleString('es-UY')}, el primer tramo paga 0,18\u00A0% en vez de 0,25\u00A0% (Decreto 38.156).`,
        source: 'calculo',
      },
      {
        text: 'La intendencia toma como referencia una contribución promedio de unos $\u00A026.000 al año: en 12 cuotas serían poco más de $\u00A02.000 por mes.',
        source: 'doce-cuotas',
      },
    ],
    scale: CI_ESCALA_2026,
    scaleYear: 2026,
    scaleSource: 'calculo',
    specialRateCap: CI_TASA_ESPECIAL_TOPE,
    workedExample: 4_000_000,
  },
  calendars: [
    {
      title: 'Las tres modalidades, desde 2027',
      rows: [
        { label: 'Al contado', when: 'El total del año en un solo pago.', source: 'cuotas' },
        {
          label: 'Tres cuotas',
          when: 'Marzo, julio y noviembre.',
          source: 'cuotas',
        },
        {
          label: 'Doce cuotas',
          when: 'Una por mes, desde enero de 2027, para quien se adhirió entre el 1/10 y el 15/12/2026.',
          source: 'doce-cuotas',
        },
      ],
      notes: [
        {
          text: 'La adhesión a las 12 cuotas cerró el 15 de diciembre de 2026, y durante 2027 no se puede cambiar la modalidad elegida. Quien no eligió sigue pagando como antes.',
          source: 'doce-cuotas',
        },
        {
          text: 'Las opciones en cuotas no tienen recargo.',
          source: 'tramite',
        },
      ],
    },
  ],
  bonuses: [
    {
      name: 'Sorteo de buenos pagadores',
      rate: 1,
      condition:
        'Entre quienes pagaron en fecha todo lo vencido en los 12 meses anteriores, sin convenios ni deudas. El de 2026 se sorteó el 11 de diciembre: 500 cuentas, y 200 más entre quienes reciben la factura por correo, no pagan en todo 2027 la contribución, la Tasa General ni la tarifa de saneamiento.',
      source: 'sorteo',
    },
  ],
  bonusNotes: [
    {
      text: 'La Intendencia no publica un descuento por pagar el año al contado: en su página del tributo, pagar en una cuota, en tres o en doce cuesta lo mismo.',
      source: 'tramite',
    },
    {
      text: 'Los ganadores del sorteo no hacen ningún trámite: la exoneración se aplica sola y la factura siguiente llega en $\u00A00.',
      source: 'sorteo',
    },
  ],
  payment: [
    ...CI_CANALES_DE_PAGO.map(text => ({ text, source: 'tramite' })),
    {
      text: `Medios: ${CI_MEDIOS.admitidos.join(', ').toLowerCase()}. ${CI_MEDIOS.excluido}`,
      source: 'tramite',
    },
    {
      text: 'Desde 2027 la factura no se manda en papel: llega por WhatsApp (escribiendo «mi contribución» al 099 019 500) o por correo electrónico.',
      source: 'doce-cuotas',
    },
  ],
  links: [
    {
      label: 'Mi gestión de facturas',
      url: 'https://mi.montevideo.gub.uy/app/migf/',
      detail:
        'Pagar en línea, ver la deuda y pedir la factura digital. Pide usuario gub.uy, el número de padrón y el de cuenta corriente.',
      source: 'tramite',
    },
    {
      label: 'WhatsApp de la Intendencia, 099 019 500',
      url: 'https://api.whatsapp.com/send?phone=59899019500',
      detail: 'Escribiendo «mi contribución» se asocia la cuenta y se recibe la factura.',
      source: 'cuotas',
    },
    {
      label: 'La página del tributo en el portal de trámites',
      url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/contribucion-inmobiliaria',
      detail: 'Medios y lugares de pago, y el PDF del cálculo del ejercicio.',
      source: 'tramite',
    },
  ],
  late: [
    {
      text: 'Hasta el día 30 después del vencimiento: multa de 0,5\u00A0% por día, lineal, sobre lo que quedó sin pagar.',
      source: 'mora',
    },
    {
      text: 'Desde el día 30: la multa pasa a ser de 15\u00A0%, y el monto se ajusta por IPC.',
      source: 'mora',
    },
    {
      text: 'Además, desde el día siguiente al vencimiento corre un recargo: una tasa anual igual a la variación del IPC de 12 meses más la tasa media de los préstamos de vivienda en UI, a noviembre del año anterior.',
      source: 'mora',
    },
  ],
  extras: [
    {
      text: `Sobre el importe del impuesto van dos adicionales: ${adicionalesMvd}.`,
      source: 'adicionales',
    },
    {
      text: `En el mismo papel viaja la Tasa General: ${(CI_TASA_GENERAL.alicuota * 1000).toLocaleString('es-UY')}\u00A0‰ del aforo con un mínimo de $\u00A0${CI_TASA_GENERAL.minimoMensual} por mes, y no la debe el propietario sino quien ocupa la vivienda.`,
      source: 'tasa-general',
    },
  ],
  notPublished: [
    'El día exacto de vencimiento de cada cuota: la Intendencia publica los meses (marzo, julio y noviembre) y el día lo trae la factura.',
    'La escala del ejercicio 2027: el portal de trámites todavía ofrece sólo el cálculo de 2026.',
  ],
  faq: [
    {
      id: 'cuotas-mvd',
      question: '¿En cuántas cuotas se paga la contribución en Montevideo?',
      answer:
        'Al contado, en tres cuotas (marzo, julio y noviembre) o, desde enero de 2027, en doce cuotas mensuales para quien se adhirió entre el 1 de octubre y el 15 de diciembre de 2026. Las opciones en cuotas no tienen recargo, y durante 2027 la modalidad elegida no se puede cambiar.',
    },
    {
      id: 'descuento-mvd',
      question: '¿Hay descuento por pagar el año entero?',
      answer:
        'La Intendencia no publica un porcentaje de descuento por pagar al contado. El premio al buen pagador es un sorteo: en el de diciembre de 2026, 700 cuentas quedaron exoneradas de la contribución, la Tasa General y la tarifa de saneamiento durante todo 2027.',
    },
    {
      id: 'factura-mvd',
      question: 'No me llegó la factura. ¿Dónde la consigo?',
      answer:
        'Desde 2027 la factura no se manda en papel. Se recibe por WhatsApp escribiendo «mi contribución» al 099 019 500, o por correo, y se puede ver y pagar en «Mi gestión de facturas» con usuario gub.uy, el número de padrón y el de cuenta corriente.',
    },
    {
      id: 'transferencia-mvd',
      question: '¿Puedo pagarla por transferencia bancaria?',
      answer:
        'No. La Intendencia aclara que la transferencia electrónica no es válida para este impuesto. Sí se puede pagar en línea desde su sitio o desde las plataformas de los bancos, con débito automático, en efectivo, cheque, letra de cambio o tarjeta de débito.',
    },
    {
      id: 'atraso-mvd',
      question: '¿Qué pasa si pago tarde?',
      answer:
        'Hasta el día 30 después del vencimiento la multa es de 0,5\u00A0% por día sobre lo impago; desde el día 30 pasa a 15\u00A0% y el monto se ajusta por IPC. Encima corre un recargo desde el día siguiente al vencimiento. Lo dice el artículo A.53 del Texto Ordenado de Montevideo.',
    },
  ],
  sources: MVD_SOURCES,
}

// ---------------------------------------------------------------------------
// Canelones
// ---------------------------------------------------------------------------

const CAN_SOURCES = sourcesReadOn(VERIFIED_AT_MVD_CAN, [
  {
    id: 'deuda',
    label:
      'Gobierno de Canelones — Consulta de deuda (bonificaciones de buen pagador y pago contado)',
    url: 'https://www.imcanelones.gub.uy/servicios/consultas/consulta-deuda',
  },
  {
    id: 'calendario',
    label: 'Gobierno de Canelones — Calendario de pagos 2026',
    url: 'https://www.imcanelones.gub.uy/servicios/consultas/calendario-pagos-2026',
  },
  {
    id: 'beneficios-2026',
    label:
      'Gobierno de Canelones — Beneficios vigentes del 10\u00A0% y 15\u00A0% para pagos de la contribución urbana y suburbana (19/1/2026)',
    url: 'https://www.imcanelones.gub.uy/noticias/beneficios-vigentes-del-10-15-pagos-contribucion-urbana-suburbana',
  },
  {
    id: 'pago-en-linea',
    label: 'Gobierno de Canelones — Pago en línea',
    url: 'https://www.imcanelones.gub.uy/servicios/tramites-y-servicios/pago-en-linea',
  },
  {
    id: 'medios',
    label: 'Gobierno de Canelones — Medios de pago de Contribución Inmobiliaria',
    url: 'https://www.imcanelones.gub.uy/servicios/tr%C3%A1mites-y-servicios/medios-pago-contribucion-inmobiliaria-canelones',
  },
  {
    id: 'duplicado',
    label: 'Gobierno de Canelones — Duplicado de recibo de pago',
    url: 'https://www.imcanelones.gub.uy/servicios/tramites-y-servicios/duplicado-de-recibo-pago',
  },
  {
    id: 'aforo',
    label:
      'Gobierno de Canelones — Resolución 11/00190, reglamentación del Decreto 8/2010 de la Junta Departamental (PDF)',
    url: 'https://www.imcanelones.gub.uy/sites/default/files/2025-06/resolucion_11_00190_decreto_8_10.pdf',
  },
])

const CAN_BUEN_PAGADOR = 0.15
const CAN_CONTADO = 0.1

const CANELONES: CiDepartamento = {
  slug: 'canelones',
  name: 'Canelones',
  verifiedAt: VERIFIED_AT_MVD_CAN,
  authority: 'Gobierno de Canelones',
  // Sin año: el calendario publicado es el de 2026 y la intendencia todavía no publicó el de 2027.
  title: 'Contribución inmobiliaria Canelones: descuentos y pago',
  description: `Canelones descuenta ${pct(CAN_BUEN_PAGADOR)} al buen pagador y ${pct(CAN_CONTADO)} por pagar el año entero antes del primer vencimiento: hasta ${pct(stackedDiscount([CAN_BUEN_PAGADOR, CAN_CONTADO]))}. Cuotas, dónde pagar y la deuda.`,
  heading: 'Contribución inmobiliaria en Canelones: descuentos, cuotas y dónde se paga',
  lead: `En Canelones la contribución urbana y suburbana se paga en seis cuotas, una cada dos meses, y tiene dos descuentos que se suman: ${pct(CAN_BUEN_PAGADOR)} si el padrón terminó el año anterior al día y ${pct(CAN_CONTADO)} si pagás el año entero antes del primer vencimiento. Juntos dan ${pct(stackedDiscount([CAN_BUEN_PAGADOR, CAN_CONTADO]))}, no 25\u00A0%, porque el segundo se calcula sobre lo que deja el primero.`,
  summary: [
    {
      label: 'Cómo se calcula',
      text: 'Sobre el valor de aforo de Catastro, por franjas. La tabla vigente no está publicada: el monto de tu padrón sale en la consulta de deuda.',
    },
    {
      label: 'Cuándo vence',
      text: 'Seis cuotas: en 2026, el 18/2, 15/4, 15/6, 17/8, 15/10 y 15/12. El calendario 2027 todavía no está publicado.',
    },
    {
      label: 'Descuento',
      text: `${pct(CAN_BUEN_PAGADOR)} buen pagador + ${pct(CAN_CONTADO)} pago contado = hasta ${pct(stackedDiscount([CAN_BUEN_PAGADOR, CAN_CONTADO]))}.`,
    },
    {
      label: 'Dónde se paga',
      text: 'En línea en la pasarela de la intendencia, en las redes de cobranza, en la oficina central o en los municipios.',
    },
  ],
  calculation: {
    facts: [
      {
        text: 'La base es el valor de aforo que tiene el padrón en la Dirección Nacional de Catastro: así lo fija la reglamentación del Decreto 8/2010, que la intendencia publica.',
        source: 'aforo',
      },
      {
        text: 'Sobre ese valor se arma el Valor Imponible Municipal y el impuesto sale por franjas. Las franjas se actualizan con los coeficientes que fija el Poder Ejecutivo para los valores inmobiliarios, y los mínimos y las tasas, cada año con el IPC de noviembre a noviembre.',
        source: 'aforo',
      },
      {
        text: 'Si la diferencia entre el aforo de Catastro y el valor real de un padrón supera el 100\u00A0%, la intendencia puede tomar el valor real como aforo.',
        source: 'aforo',
      },
    ],
    scale: null,
    scaleYear: null,
    scaleSource: null,
    specialRateCap: null,
    workedExample: null,
  },
  calendars: [
    {
      title: 'Calendario 2026',
      rows: [
        {
          label: 'Urbana y suburbana',
          when: '18/2, 15/4, 15/6, 17/8, 15/10 y 15/12 (todos los padrones).',
          source: 'calendario',
        },
        {
          label: 'Rural',
          when: '15/5, 15/7, 15/9 y 15/11 (todos los padrones).',
          source: 'calendario',
        },
      ],
      notes: [
        {
          text: 'El calendario es uno solo para todos los padrones: no depende del último dígito.',
          source: 'calendario',
        },
        {
          text: 'El descuento por pago contado de 2026 se podía tomar hasta el 18 de febrero inclusive, el día del primer vencimiento.',
          source: 'beneficios-2026',
        },
      ],
    },
  ],
  bonuses: [
    {
      name: 'Buen pagador',
      rate: CAN_BUEN_PAGADOR,
      condition:
        'Si al terminar el año anterior el padrón estaba al día y sin deuda convenida de ese año. Se calcula sobre el total a pagar del año, sin la TSA.',
      source: 'deuda',
    },
    {
      name: 'Pago contado',
      rate: CAN_CONTADO,
      condition:
        'Si se pagan todas las cuotas del año antes del primer vencimiento. También sobre el total, sin la TSA.',
      source: 'deuda',
    },
  ],
  bonusNotes: [
    {
      text: `Si corresponden las dos, primero se calcula la de buen pagador y después la de pago contado sobre el saldo: el máximo es ${pct(stackedDiscount([CAN_BUEN_PAGADOR, CAN_CONTADO]))}.`,
      source: 'deuda',
    },
    {
      text: 'Las dos bonificaciones son sólo para la contribución urbana y suburbana: la rural no las tiene.',
      source: 'deuda',
    },
  ],
  payment: [
    {
      text: 'En línea, en la pasarela de pagos de la intendencia, ingresando con usuario ID Uruguay. Paga con BROU, Bandes, BBVA, Santander, Banque Heritage, BTG Pactual, Scotiabank, Itaú, Banred y Prex.',
      source: 'pago-en-linea',
    },
    {
      text: 'En efectivo, en las redes externas de cobranza.',
      source: 'medios',
    },
    {
      text: 'Con tarjeta de débito o de crédito, en la oficina central (Tomás Berreta 370, Canelones) o en un Municipio de cercanía, de lunes a viernes de 9:00 a 15:30.',
      source: 'medios',
    },
  ],
  links: [
    {
      label: 'Consulta de deuda',
      url: 'https://www.imcanelones.gub.uy/servicios/consultas/consulta-deuda',
      detail:
        'Lo que debe el padrón, con montos y vencimientos. También se puede suscribir al informe de deuda.',
      source: 'deuda',
    },
    {
      label: 'Pagar en línea',
      url: 'https://pasarelapagos.imcanelones.gub.uy/pasarela-frontend/',
      detail: 'La pasarela de pagos de la intendencia, con usuario ID Uruguay.',
      source: 'pago-en-linea',
    },
    {
      label: 'Duplicado del recibo',
      url: 'https://www.imcanelones.gub.uy/servicios/tramites-y-servicios/duplicado-de-recibo-pago',
      detail: 'El comprobante de una factura ya pagada.',
      source: 'duplicado',
    },
  ],
  late: null,
  extras: [
    {
      text: 'La factura de la contribución urbana y suburbana suma los tributos conexos y la Tasa de Servicio Administrativo (TSA). Los descuentos no se aplican a la TSA.',
      source: 'aforo',
    },
  ],
  notPublished: [
    'El calendario de cuotas de 2027: el sitio de la intendencia publica el de 2026 y la página del de 2027 todavía no existe.',
    'La tabla de franjas, alícuotas y mínimos vigente.',
    'Las multas y recargos por pagar tarde, en una página o una norma vigente del sitio.',
  ],
  faq: [
    {
      id: 'descuento-can',
      question: '¿Cuánto descuento tiene la contribución en Canelones?',
      answer: `Dos que se suman: ${pct(CAN_BUEN_PAGADOR)} si el padrón terminó el año anterior al día y sin deuda convenida, y ${pct(CAN_CONTADO)} si pagás todas las cuotas antes del primer vencimiento. Primero se aplica el de buen pagador y después el de contado sobre el saldo, así que el máximo es ${pct(stackedDiscount([CAN_BUEN_PAGADOR, CAN_CONTADO]))}. Ninguno se aplica a la Tasa de Servicio Administrativo.`,
    },
    {
      id: 'cuotas-can',
      question: '¿Cuándo vence la contribución en Canelones?',
      answer:
        'Son seis cuotas, una cada dos meses. En 2026 la urbana y suburbana venció el 18 de febrero, el 15 de abril, el 15 de junio, el 17 de agosto, el 15 de octubre y el 15 de diciembre, igual para todos los padrones. La rural vence en mayo, julio, setiembre y noviembre. El calendario 2027 todavía no está en el sitio de la intendencia.',
    },
    {
      id: 'pagar-can',
      question: '¿Cómo pago la contribución de Canelones por internet?',
      answer:
        'En la pasarela de pagos de la intendencia, ingresando con usuario ID Uruguay. Acepta BROU, Bandes, BBVA, Santander, Banque Heritage, BTG Pactual, Scotiabank, Itaú, Banred y Prex. En efectivo se paga en las redes de cobranza, y con tarjeta en la oficina central o en los municipios.',
    },
    {
      id: 'rural-can',
      question: '¿La contribución rural tiene los mismos descuentos?',
      answer:
        'No. La intendencia aclara que las bonificaciones de buen pagador y de pago contado son sólo para la contribución urbana y suburbana. La rural tiene su propio calendario: cuatro cuotas, en mayo, julio, setiembre y noviembre.',
    },
  ],
  sources: CAN_SOURCES,
}

// ---------------------------------------------------------------------------
// Colonia
// ---------------------------------------------------------------------------

const COL_EXONERACION_URL = 'https://www.colonia.gub.uy/index.php?x=s&i=122'
const COL_JUBILADOS_URL =
  'https://www.colonia.gub.uy/uploads/a088ab5afc1bf96ae3ce8a4cc507b59a0bd03a35.pdf'

const COL_SOURCES = sourcesReadOn(VERIFIED_AT_COLONIA, [
  {
    id: 'urbana',
    label:
      'Intendencia de Colonia — Contribución Inmobiliaria Urbana y Suburbana (calendario 2026, descuentos y pago)',
    url: 'https://www.colonia.gub.uy/index.php?x=unTramitesYServicios&p=overall&y=fe5dbbcea5ce7e2988b8c69bcfdfde8904aabc1f',
  },
  {
    id: 'rural',
    label: 'Intendencia de Colonia — Contribución Inmobiliaria Rural (calendario 2026)',
    url: 'https://www.colonia.gub.uy/index.php?x=unTramitesYServicios&p=overall&y=0ade7c2cf97f75d009975f4d720d1fa6c19f4897',
  },
  {
    id: 'totic',
    label:
      'Intendencia de Colonia — Texto Ordenado de Tributos e Ingresos (TOTIC), vigente al 29/10/2026 (PDF)',
    url: 'https://www.colonia.gub.uy/uploads/normativa/TOTIC%2029102026.pdf',
  },
  {
    id: 'exoneracion',
    label: 'Intendencia de Colonia — Exoneración de Contribución Inmobiliaria 2026',
    url: COL_EXONERACION_URL,
  },
  {
    id: 'jubilados',
    label:
      'Intendencia de Colonia — Declaración jurada de jubilados y pensionistas, exoneración 2026 (PDF)',
    url: COL_JUBILADOS_URL,
  },
  {
    id: 'instructivo',
    label: 'Intendencia de Colonia — Instructivo para consultar, emitir y pagar recibos (PDF)',
    url: 'https://www.colonia.gub.uy/uploads/Instructivo%20para%20Consulta-Emision-Pagos%20de%20Recibos%20de%20Contribucion%20Urbana-SubUrbana%20via%20Web.pdf',
  },
])

const COLONIA: CiDepartamento = {
  slug: 'colonia',
  name: 'Colonia',
  verifiedAt: VERIFIED_AT_COLONIA,
  authority: 'Intendencia de Colonia',
  // Sin año: el calendario publicado es el de 2026.
  title: 'Contribución inmobiliaria Colonia: vencimientos y pago',
  description:
    'En Colonia se paga en 5 cuotas y la primera vence en mayo: 10 % de descuento al contado y 5 % por pagar en fecha. Jubilados, deuda y dónde se paga.',
  heading: 'Contribución inmobiliaria en Colonia: vencimientos, descuentos y dónde se paga',
  lead: 'En Colonia la contribución urbana y suburbana se paga en cinco cuotas, y la primera venció en mayo en 2026, no en febrero ni en marzo como en otros departamentos. Pagar todo el año junto dentro del plazo de la primera cuota tiene 10\u00A0% de descuento para el buen pagador, y cada cuota pagada en fecha, 5\u00A0%. Lo que llega antes es el pedido de exoneración de los jubilados: en 2026 cerró en marzo.',
  summary: [
    {
      label: 'Cómo se calcula',
      text: 'Por franjas sobre el valor imponible, con alícuotas distintas para la capital, el resto del departamento y las zonas suburbanas.',
    },
    {
      label: 'Cuándo vence',
      text: 'Cinco cuotas: en 2026, el 8/5, 26/6, 21/8, 23/10 y 23/12. El calendario 2027 todavía no está publicado.',
    },
    {
      label: 'Descuento',
      text: '10\u00A0% al contado siendo buen pagador, o 5\u00A0% por pagar en fecha. Jubilados con un tope de ingresos: 50\u00A0%.',
    },
    {
      label: 'Dónde se paga',
      text: 'En línea con el número de padrón, en Abitab, Redpagos o el Correo, o en las oficinas de la intendencia.',
    },
  ],
  calculation: {
    facts: [
      {
        text: 'Se calcula por franjas sobre el valor imponible del padrón, que se ajusta cada año por la inflación del año anterior.',
        source: 'totic',
      },
      {
        text: 'Hay un mínimo: el impuesto de un padrón no puede ser menor a 2 unidades reajustables (UR) de enero.',
        source: 'totic',
      },
      {
        text: 'Los padrones de los balnearios pagan con las alícuotas urbanas del resto del departamento, no con las de Colonia del Sacramento.',
        source: 'totic',
      },
      {
        text: 'Si construiste, reformaste o ampliaste, el valor imponible nuevo lo determina la Dirección de Catastro de la intendencia.',
        source: 'totic',
      },
    ],
    scale: null,
    scaleYear: null,
    scaleSource: null,
    specialRateCap: null,
    workedExample: null,
    zones: {
      rows: [
        { zone: 'Urbana, Colonia del Sacramento', from: 0.007443, to: 0.01915 },
        { zone: 'Urbana, resto del departamento', from: 0.007443, to: 0.019929 },
        { zone: 'Suburbana, en todo el departamento', from: 0.012, to: 0.0245 },
      ],
      source: 'totic',
    },
  },
  calendars: [
    {
      title: 'Urbana y suburbana, 2026',
      rows: [
        { label: 'Primera cuota o pago contado', when: '8 de mayo de 2026', source: 'urbana' },
        { label: 'Segunda cuota', when: '26 de junio de 2026', source: 'urbana' },
        { label: 'Tercera cuota', when: '21 de agosto de 2026', source: 'urbana' },
        { label: 'Cuarta cuota', when: '23 de octubre de 2026', source: 'urbana' },
        { label: 'Quinta cuota', when: '23 de diciembre de 2026', source: 'urbana' },
      ],
      notes: [
        {
          text: 'Para pagar el año en curso hay que estar al día con la contribución de los años anteriores y con los convenios.',
          source: 'urbana',
        },
      ],
    },
    {
      title: 'Rural, 2026',
      rows: [
        { label: 'Primera cuota', when: '24 de julio de 2026', source: 'rural' },
        { label: 'Segunda cuota', when: '21 de agosto de 2026', source: 'rural' },
        { label: 'Tercera cuota', when: '23 de octubre de 2026', source: 'rural' },
        { label: 'Cuarta cuota', when: '20 de noviembre de 2026', source: 'rural' },
        { label: 'Quinta cuota', when: '22 de diciembre de 2026', source: 'rural' },
      ],
      notes: [
        {
          text: 'Los padrones rurales de hasta 50 hectáreas de índice CONEAT pueden pedir la exoneración de la Ley 19.355 en las oficinas administrativas de la intendencia.',
          source: 'rural',
        },
      ],
    },
  ],
  bonuses: [
    {
      name: 'Pago contado',
      rate: 0.1,
      condition:
        'Pagar el año entero dentro del plazo de la primera cuota y ser buen pagador: haber pagado en fecha, por lo menos, todo el último año (artículo 20).',
      source: 'totic',
    },
    {
      name: 'Pago en fecha',
      rate: 0.05,
      condition: 'Cada cuota que se paga antes de que venza.',
      source: 'urbana',
    },
    {
      name: 'Jubilados y pensionistas',
      rate: 0.5,
      condition:
        'Si los ingresos de todo el núcleo familiar no pasan de 10 BPC ($\u00A068.640 en el formulario de 2026), es la única propiedad, vive ahí y el valor real no pasa del tope: $\u00A0889.898 en ese formulario.',
      source: 'jubilados',
    },
  ],
  bonusNotes: [
    {
      text: 'La ficha del trámite dice sólo «pago contado: 10\u00A0% de descuento». La condición de buen pagador la pone el decreto que la intendencia recoge en el artículo 20 de su Texto Ordenado.',
      source: 'totic',
    },
    {
      text: 'La exoneración de jubilados no es automática: quien la tuvo antes la tiene que volver a pedir cada año, con la declaración jurada, en la oficina de la intendencia de su localidad.',
      source: 'exoneracion',
    },
    {
      text: 'Esa exoneración es de la mitad de la contribución: la tasa de limpieza y el impuesto de alumbrado se pagan igual.',
      source: 'jubilados',
    },
  ],
  bonusDiscrepancy: {
    summary: 'La intendencia dio dos fechas para pedir la exoneración de 2026.',
    versions: [
      {
        source: 'La página de exoneraciones',
        says: 'que se presenta hasta el último día hábil de marzo de 2026',
        url: COL_EXONERACION_URL,
      },
      {
        source: 'El formulario de jubilados',
        says: 'que se recibe solamente hasta el 13 de marzo de 2026',
        url: COL_JUBILADOS_URL,
      },
    ],
    advice:
      'Las fechas de 2027 no están publicadas: para no quedar afuera, presentala antes de mediados de marzo.',
    checkedOn: VERIFIED_AT_COLONIA,
  },
  payment: [
    {
      text: 'En línea, desde la consulta de la intendencia: se entra como usuario no registrado, se busca el padrón por localidad y número, y se paga con el banco que elijas de la lista.',
      source: 'instructivo',
    },
    {
      text: 'En Abitab, Redpagos o el Correo Uruguayo, con el recibo impreso de esa misma consulta. El recibo sirve hasta el vencimiento que trae escrito: después hay que emitir otro.',
      source: 'instructivo',
    },
    {
      text: 'En las oficinas de la intendencia de todo el departamento. Los convenios y las exoneraciones se tramitan ahí o en la oficina de Colonia en Montevideo.',
      source: 'urbana',
    },
  ],
  links: [
    {
      label: 'Consultar la deuda, emitir el recibo y pagar',
      url: 'https://sistemas.colonia.gub.uy/ords/f?p=204',
      detail: 'Pide la localidad y el número de padrón. No hace falta tener usuario.',
      source: 'instructivo',
    },
    {
      label: 'La ficha del trámite',
      url: 'https://www.colonia.gub.uy/index.php?x=unTramitesYServicios&p=overall&y=fe5dbbcea5ce7e2988b8c69bcfdfde8904aabc1f',
      detail: 'El calendario del año y los descuentos, como los publica la intendencia.',
      source: 'urbana',
    },
    {
      label: 'Formularios de exoneración',
      url: COL_EXONERACION_URL,
      detail: 'Jubilados y pensionistas, cooperativas de vivienda, instituciones y otros.',
      source: 'exoneracion',
    },
  ],
  late: [
    {
      text: 'Dentro de los cinco días hábiles siguientes al vencimiento, la multa es de 5\u00A0% de lo que quedó sin pagar.',
      source: 'totic',
    },
    {
      text: 'Después y hasta los 90 días corridos, 10\u00A0%. Pasados los 90 días, 20\u00A0%.',
      source: 'totic',
    },
    {
      text: 'A la multa se suma un recargo mensual que se calcula día por día.',
      source: 'totic',
    },
    {
      text: 'La deuda se puede financiar en hasta 36 cuotas mensuales, y en hasta 60 si se acredita que no se puede pagar así.',
      source: 'totic',
    },
    {
      text: 'La contribución urbana y suburbana prescribe a los 10 años.',
      source: 'totic',
    },
  ],
  extras: [
    {
      text: 'La sobretasa de salubridad y limpieza, para los padrones que tienen ese servicio: se calcula con la mitad de las alícuotas de la contribución, y el doble de eso si pasa el saneamiento por el frente y la casa no está conectada.',
      source: 'totic',
    },
    {
      text: 'Los terrenos baldíos urbanos pagan un impuesto aparte de 10\u00A0% del valor, que sube a 20\u00A0% en las zonas turísticas que fije la intendencia y a 30\u00A0% sobre General Flores, Artigas y las ramblas Cristóbal Colón y de las Américas de Colonia del Sacramento.',
      source: 'totic',
    },
    {
      text: 'Para ese impuesto también es baldío el terreno con una construcción que vale menos del doble que el terreno.',
      source: 'totic',
    },
    {
      text: 'El alumbrado público no viene acá: se cobra en la factura de UTE, salvo que el padrón no tenga un servicio de luz a nombre de nadie.',
      source: 'totic',
    },
  ],
  notPublished: [
    'El calendario de 2027: la ficha del trámite todavía tiene el de 2026.',
    'El plazo y los topes de 2027 para pedir la exoneración.',
    'Las franjas en pesos de hoy: el Texto Ordenado trae las del decreto de 2011. El monto de tu padrón sale en la consulta de deuda.',
  ],
  faq: [
    {
      id: 'vencimiento-col',
      question: '¿Cuándo vence la contribución inmobiliaria en Colonia?',
      answer:
        'Son cinco cuotas. En 2026 la urbana y suburbana venció el 8 de mayo, el 26 de junio, el 21 de agosto, el 23 de octubre y el 23 de diciembre; la rural, entre julio y diciembre. El calendario de 2027 todavía no está en el sitio de la intendencia.',
    },
    {
      id: 'descuento-col',
      question: '¿Cuánto descuento hay por pagar todo el año junto?',
      answer:
        'Un 10\u00A0%, si pagás dentro del plazo de la primera cuota y sos buen pagador, es decir, si pagaste en fecha por lo menos todo el último año. Si pagás en cuotas, cada una pagada en fecha tiene 5\u00A0%.',
    },
    {
      id: 'deuda-col',
      question: '¿Cómo consulto la deuda por número de padrón?',
      answer:
        'En la consulta en línea de la intendencia, entrando como usuario no registrado. Elegís la localidad, escribís el número de padrón y ves la cuenta corriente. Desde ahí se emite el recibo para pagar en una red de cobranza o se paga con el banco.',
    },
    {
      id: 'jubilados-col',
      question: '¿Los jubilados pagan contribución en Colonia?',
      answer:
        'Pagan la mitad si los ingresos del núcleo familiar no pasan de 10 BPC, es su única propiedad, viven ahí y el valor real no supera el tope del año. Se pide de nuevo cada año, y en 2026 el plazo cerró en marzo. La tasa de limpieza y el alumbrado se pagan igual.',
    },
    {
      id: 'atraso-col',
      question: '¿Qué multa hay por pagar tarde?',
      answer:
        'Un 5\u00A0% si pagás dentro de los cinco días hábiles siguientes, 10\u00A0% hasta los 90 días y 20\u00A0% después, más un recargo que corre día por día.',
    },
  ],
  sources: COL_SOURCES,
}

// ---------------------------------------------------------------------------
// Maldonado
// ---------------------------------------------------------------------------

const MAL_CALENDARIO_URL =
  'https://www.maldonado.gub.uy/noticias/contribucion-inmobiliaria-pagando-hasta-1o-febrero-se-accedera-bonificaciones'
const MAL_PORTAL_URL = 'https://www.maldonado.gub.uy/portal-tributario'
const MAL_DEUDORES_URL =
  'https://www.maldonado.gub.uy/noticias/rige-tramite-online-deudores-tributos-municipales-que-pagan-hasta-25000-pesos-anuales'

const MAL_SOURCES = sourcesReadOn(VERIFIED_AT_MALDONADO, [
  {
    id: 'calendario',
    label: 'Intendencia de Maldonado — Resolución 12486/2026: plazos y descuentos de 2027 (PDF)',
    url: 'https://www.maldonado.gub.uy/sites/default/files/2026-12/RESOL.%2012486-26.pdf',
  },
  {
    id: 'minimos',
    label: 'Intendencia de Maldonado — Resolución 12487/2026: ajuste y mínimos de 2027 (PDF)',
    url: 'https://www.maldonado.gub.uy/sites/default/files/2026-12/RESOL.%2012487-26.pdf',
  },
  {
    id: 'atencion',
    label: 'Intendencia de Maldonado — Anuncio del pago 2027, con días y horarios (21/12/2026)',
    url: MAL_CALENDARIO_URL,
  },
  {
    id: 'portal',
    label: 'Intendencia de Maldonado — Portal Tributario (consulta, pago y lugares)',
    url: MAL_PORTAL_URL,
  },
  {
    id: 'digesto',
    label: 'Intendencia de Maldonado — Digesto departamental, tributos',
    url: 'https://digesto.maldonado.gub.uy/armado-volumen/13',
  },
  {
    id: 'ambiental',
    label:
      'IMPO — Decreto Departamental de Maldonado 4113/025 (adicional ambiental, única propiedad)',
    url: 'https://www.impo.com.uy/bases/decretos-junta-depart-maldonado-nd/4113-2025',
  },
  {
    id: 'presupuesto',
    label: 'IMPO — Decreto Departamental de Maldonado 4036/021 (jubilados, alumbrado, baldíos)',
    url: 'https://www.impo.com.uy/bases/decretos-junta-depart-maldonado-nd/4036-2021',
  },
  {
    id: 'discapacidad',
    label: 'IMPO — Decreto Departamental de Maldonado 4114/025 (hogares con discapacidad)',
    url: 'https://www.impo.com.uy/bases/decretos-junta-depart-maldonado-nd/4114-2025',
  },
  {
    id: 'jubilados',
    label: 'Intendencia de Maldonado — Exoneración para jubilados y pensionistas, plazo de 2026',
    url: 'https://www.maldonado.gub.uy/noticias/jubilados-pensionistas-pueden-realizar-tramite-exoneracion-contribucion-inmobiliaria-hasta',
  },
  {
    id: 'deudores',
    label: 'IMPO — Decreto Departamental de Maldonado 4125/026 (facilidades para deudores)',
    url: 'https://www.impo.com.uy/bases/decretos-junta-depart-maldonado-nd/4125-2026',
  },
  {
    id: 'deudores-tramite',
    label: 'Intendencia de Maldonado — Trámite en línea para deudores (2/10/2026)',
    url: MAL_DEUDORES_URL,
  },
  {
    id: 'rural',
    label: 'Intendencia de Maldonado — Contribución Inmobiliaria Rural, ejercicio 2026',
    url: 'https://www.maldonado.gub.uy/noticias/contribucion-inmobiliaria-rural-criterios-montos-definidos-ejercicio-2026',
  },
])

/** Debajo de esta suma, la factura de 2027 se puede pagar en cinco cuotas (Resolución 12486/2026). */
const MAL_TOPE_CUOTAS = 30_692

const MALDONADO: CiDepartamento = {
  slug: 'maldonado',
  name: 'Maldonado',
  verifiedAt: VERIFIED_AT_MALDONADO,
  authority: 'Intendencia de Maldonado',
  title: 'Contribución inmobiliaria Maldonado 2027: fechas y descuento',
  description:
    'En Maldonado, pagar todo 2027 entre el 1/1 y el 1/2 tiene 6 % de descuento. Hasta el 1/3 no hay recargo, y si no llega a $ 30.692 va en 5 cuotas.',
  heading: 'Contribución inmobiliaria en Maldonado 2027: descuento, cuotas y dónde se paga',
  lead: 'En Maldonado y Punta del Este, pagar la contribución de todo 2027 entre el 1.º de enero y el 1.º de febrero tiene 6\u00A0% de descuento. Del 2 de febrero al 1.º de marzo se paga sin descuento y sin recargo. En cinco cuotas sólo puede pagar quien tiene una factura anual menor a $\u00A030.692.',
  summary: [
    {
      label: 'Cuánto sube',
      text: 'Un 5,04\u00A0% en 2027, por la inflación. El monto de tu padrón se consulta desde el 1.º de enero.',
    },
    {
      label: 'Cuándo vence',
      text: 'El año entero, el 1.º de marzo de 2027. En cuotas: 1/3, 30/4, 30/6, 31/8 y 1/11.',
    },
    {
      label: 'Descuento',
      text: '6\u00A0% pagando hasta el 1.º de febrero, más 1\u00A0% por año de buen pagador.',
    },
    {
      label: 'Dónde se paga',
      text: 'En el Portal Tributario, en Abitab, Redpagos o el Correo, o en las cajas del Campus.',
    },
  ],
  calculation: {
    facts: [
      {
        text: 'Se calcula sobre el valor imponible del padrón, que en Maldonado lo fija la Dirección de Agrimensura y Catastro de la propia intendencia.',
        source: 'digesto',
      },
      {
        text: 'Ese valor se ajusta cada 1.º de enero por la inflación de los doce meses cerrados en noviembre. Para 2027 el ajuste es de 5,04\u00A0%.',
        source: 'minimos',
      },
      {
        text: 'En la misma factura va el adicional Impuesto General Ambiental, que paga la limpieza y los residuos: 3\u00A0% del monto imponible de la contribución en una vivienda.',
        source: 'ambiental',
      },
      {
        text: 'También va el adicional de Alumbrado Público, de 3,5\u00A0% sobre la misma base.',
        source: 'presupuesto',
      },
    ],
    scale: null,
    scaleYear: null,
    scaleSource: null,
    specialRateCap: null,
    workedExample: null,
    ownValuation: true,
    minimums: {
      year: 2027,
      rows: [
        {
          name: 'Contribución Inmobiliaria',
          basis: 'Sobre el valor imponible del padrón',
          amount: 4849,
          always: true,
        },
        {
          name: 'Adicional Impuesto General Ambiental',
          basis:
            '3\u00A0% del monto imponible de la contribución; 4\u00A0% en restaurantes y hoteles de más de 60 habitaciones con restaurante, y 6\u00A0% en shoppings y supermercados grandes',
          amount: 4849,
          always: true,
        },
        {
          name: 'Adicional Alumbrado Público',
          basis: '3,5\u00A0% del monto imponible de la contribución',
          amount: 2149,
          always: true,
        },
        {
          name: 'Tasa de Conservación de Pavimento',
          basis: 'Sólo los padrones a los que se les cobra',
          amount: 2149,
          always: false,
        },
      ],
      source: 'minimos',
    },
  },
  calendars: [
    {
      title: 'Pago de todo el año 2027',
      rows: [
        {
          label: 'Con 6\u00A0% de descuento',
          when: 'Del 1.º de enero al 1.º de febrero de 2027',
          source: 'calendario',
        },
        {
          label: 'Sin descuento ni recargo',
          when: 'Del 2 de febrero al 1.º de marzo de 2027',
          source: 'calendario',
        },
      ],
      notes: [
        {
          text: 'El 31 de enero y el 28 de febrero de 2027 caen domingo: por eso los dos plazos se corren al lunes siguiente.',
          source: 'calendario',
        },
      ],
    },
    {
      title: 'En cinco cuotas, 2027',
      rows: [
        { label: 'Primera cuota', when: '1.º de marzo de 2027', source: 'calendario' },
        { label: 'Segunda cuota', when: '30 de abril de 2027', source: 'calendario' },
        { label: 'Tercera cuota', when: '30 de junio de 2027', source: 'calendario' },
        { label: 'Cuarta cuota', when: '31 de agosto de 2027', source: 'calendario' },
        { label: 'Quinta cuota', when: '1.º de noviembre de 2027', source: 'calendario' },
      ],
      notes: [
        {
          text: `Sólo si la contribución y los tributos que vienen con ella suman menos de $\u00A0${MAL_TOPE_CUOTAS.toLocaleString('es-UY')} en el año. Las cuotas se ajustan por la inflación.`,
          source: 'calendario',
        },
        {
          text: 'La contribución rural va aparte y se cobra más tarde: la de 2026 venció el 3 de noviembre.',
          source: 'rural',
        },
      ],
    },
  ],
  bonuses: [
    {
      name: 'Pago del año en enero',
      rate: 0.06,
      condition:
        'Pagar todo 2027 entre el 1.º de enero y el 1.º de febrero. Corre sobre la contribución y los tributos que se cobran con ella.',
      source: 'calendario',
    },
    {
      name: 'Buen pagador',
      rate: 0.01,
      condition:
        'Pagar el total en enero o febrero dos años seguidos. Suma 1\u00A0% más por cada año siguiente, hasta un máximo de 8\u00A0%.',
      source: 'calendario',
    },
    {
      name: 'Jubilados y pensionistas',
      rate: 1,
      condition:
        'Única propiedad en la que viven, si la contribución que les toca es la mínima. Si es de hasta el doble de la mínima, se exonera 50\u00A0%.',
      source: 'presupuesto',
    },
    {
      name: 'Única propiedad, ingresos bajos',
      rate: 0.5,
      condition:
        'Ingresos del hogar de hasta 9 BPC, sin comercio en el padrón y un aforo cercano al mínimo. En hogares de un solo adulto con menores a cargo es 60\u00A0%.',
      source: 'ambiental',
    },
    {
      name: 'Hogares con discapacidad',
      rate: 1,
      condition:
        'Única propiedad, ingresos de menos de 25 BPC y un integrante con discapacidad permanente que le impide trabajar. Baja a 50\u00A0% o 10\u00A0% cuando la contribución es más alta.',
      source: 'discapacidad',
    },
  ],
  bonusNotes: [
    {
      text: 'Si se te pasa el 1.º de febrero, pagar el total durante ese mes igual cuenta para el buen pagador. La resolución habla de pagar antes del 28 de febrero: el 1.º de marzo no tiene recargo, pero no conviene llegar a ese día.',
      source: 'calendario',
    },
    {
      text: 'Un solo año sin pagar en enero o febrero hace perder todo lo acumulado como buen pagador, y se vuelve a empezar.',
      source: 'calendario',
    },
    {
      text: 'Las exoneraciones se piden todos los años y antes de que empiece el ejercicio. Para 2027, el anuncio de la intendencia a jubilados y pensionistas puso como plazo el 31 de octubre de 2026.',
      source: 'jubilados',
    },
  ],
  payment: [
    {
      text: 'En línea, en el Portal Tributario: se busca por padrón y localidad, o por el Código Municipal del recibo, y se paga con tarjeta o por transferencia. También desde Banred o Sistarbanc.',
      source: 'portal',
    },
    {
      text: 'En Abitab, Redpagos o el Correo, y por débito automático si lo gestionás en tu banco.',
      source: 'portal',
    },
    {
      text: 'En las cajas de la Oficina de Tributos, planta baja de la Tribuna Oeste del Campus de Maldonado. Del 4 al 8 de enero atienden de 9:15 a 14:45, y el 6 cierran.',
      source: 'atencion',
    },
    {
      text: 'Del 11 al 29 de enero, de lunes a viernes de 9:15 a 18:00. Además, el sábado 30 de enero de 9:00 a 15:00 y el lunes 1.º de febrero de 9:15 a 18:00.',
      source: 'atencion',
    },
    {
      text: 'En los municipios, salvo los de Maldonado y Punta del Este, que tienen tótems de autogestión.',
      source: 'portal',
    },
  ],
  links: [
    {
      label: 'Consultar el monto y pagar',
      url: MAL_PORTAL_URL,
      detail:
        'Contribución urbana y rural, convenios y duplicado de recibo. Lo de 2027, desde el 1.º de enero.',
      source: 'portal',
    },
    {
      label: 'Pedir las facilidades para deudores',
      url: MAL_DEUDORES_URL,
      detail:
        'El anuncio de la intendencia, con el formulario en línea. Hasta el 31 de marzo de 2027.',
      source: 'deudores-tramite',
    },
  ],
  late: [
    {
      text: 'La multa es de 2\u00A0% por cada mes o fracción de atraso, con un máximo de 20\u00A0%.',
      source: 'digesto',
    },
    {
      text: 'A la multa se suma un recargo por mes. El Digesto publica 1\u00A0% y la intendencia lo puede cambiar cada año.',
      source: 'digesto',
    },
    {
      text: 'Hasta el 31 de marzo de 2027 hay un plan para ponerse al día sin multas ni recargos: la deuda se actualiza sólo por inflación. No alcanza a la contribución rural.',
      source: 'deudores',
    },
    {
      text: 'Si en 2026 la contribución y sus dos adicionales sumaron hasta $\u00A025.000, el plan da hasta 10\u00A0% de descuento al contado o hasta 24 cuotas en unidades indexadas. Lo que venció hace más de cinco años no entra en la cuenta.',
      source: 'deudores',
    },
    {
      text: 'Si sumaron más, lo estudia una comisión: hasta 5\u00A0% de descuento al contado o hasta 12 cuotas, con 10\u00A0% de interés anual.',
      source: 'deudores',
    },
    {
      text: 'Dejar de pagar tres cuotas seguidas del plan hace volver las multas y los recargos.',
      source: 'deudores',
    },
  ],
  extras: [
    {
      text: 'El Impuesto a los Terrenos Baldíos se cobra junto con la contribución, por metro cuadrado y según la zona.',
      source: 'digesto',
    },
    {
      text: 'En las zonas balnearias se puede pedir la exoneración del baldío para un parque arbolado o ajardinado lindero a la casa, del mismo dueño. La primera vez, antes del 31 de enero; después, con una declaración jurada cada año hasta esa misma fecha.',
      source: 'digesto',
    },
    {
      text: 'La Tasa Forestal, donde corresponde, es de 0,001 UR por metro cuadrado.',
      source: 'minimos',
    },
    {
      text: 'El adicional de videovigilancia ya no se cobra: venció el 31 de diciembre de 2025.',
      source: 'ambiental',
    },
  ],
  notPublished: [
    'La tabla vigente de alícuotas de la contribución: no la encontramos en las resoluciones de 2027 ni en el Digesto. El monto sale en la consulta por padrón.',
    'El texto de 2027 en el Portal Tributario: los horarios de caja ya son los nuevos, pero las cuotas y el tope que muestra son los de 2026.',
    'El plazo para pedir las exoneraciones de 2028.',
  ],
  faq: [
    {
      id: 'vencimiento-mal',
      question: '¿Cuándo vence la contribución inmobiliaria 2027 en Maldonado?',
      answer:
        'El 1.º de marzo de 2027 es el último día para pagar el año entero sin recargo. Con el 6\u00A0% de descuento, el plazo termina antes: el 1.º de febrero. En cuotas vence el 1.º de marzo, el 30 de abril, el 30 de junio, el 31 de agosto y el 1.º de noviembre.',
    },
    {
      id: 'cuotas-mal',
      question: '¿Se puede pagar en cuotas?',
      answer:
        'Sí, en cinco, si la contribución y los tributos que vienen con ella suman menos de $\u00A030.692 en el año. Las cuotas se ajustan por inflación y no tienen el descuento de enero.',
    },
    {
      id: 'buen-pagador-mal',
      question: '¿Cómo funciona el descuento de buen pagador?',
      answer:
        'Desde el segundo año seguido en que pagás el total en enero o febrero, tenés 1\u00A0%, y suma otro 1\u00A0% cada año hasta 8\u00A0%. Si un año no pagás en esos meses, perdés lo acumulado.',
    },
    {
      id: 'punta-mal',
      question: '¿En Punta del Este se paga distinto?',
      answer:
        'No cambian las fechas ni los descuentos: la contribución la cobra la Intendencia de Maldonado para todo el departamento, también en Punta del Este, Piriápolis, San Carlos y José Ignacio. Lo que cambia es el valor imponible de cada padrón, que la intendencia puede diferenciar por zona.',
    },
    {
      id: 'deuda-mal',
      question: 'Debo años anteriores, ¿qué puedo hacer?',
      answer:
        'Hasta el 31 de marzo de 2027 podés entrar en un plan que saca multas y recargos y deja la deuda ajustada por inflación. Se paga al contado con un descuento o en cuotas, y se inicia en línea.',
    },
  ],
  sources: MAL_SOURCES,
}

// ---------------------------------------------------------------------------
// El catálogo
// ---------------------------------------------------------------------------

const DEPARTAMENTOS: readonly CiDepartamento[] = Object.freeze([
  MONTEVIDEO,
  CANELONES,
  MALDONADO,
  COLONIA,
])

export function ciDepartamentoSlugs(): string[] {
  return DEPARTAMENTOS.map(d => d.slug)
}

export function isCiDepartamentoSlug(slug: string): boolean {
  return DEPARTAMENTOS.some(d => d.slug === slug)
}

export function ciDepartamentoPath(slug: string): string {
  return `${CI_HUB_PATH}/${slug}`
}

export function getCiDepartamento(slug: string): CiDepartamento | undefined {
  return DEPARTAMENTOS.find(d => d.slug === slug)
}

export function listCiDepartamentos(): readonly CiDepartamento[] {
  return DEPARTAMENTOS
}

/** La fuente de un dato, por su `id`. Tira si el catálogo nombra una fuente que no declaró. */
export function ciDeptSource(dept: CiDepartamento, id: string): CiDeptSource {
  const source = dept.sources.find(s => s.id === id)
  if (!source) throw new Error(`Fuente desconocida «${id}» en ${dept.slug}`)
  return source
}
